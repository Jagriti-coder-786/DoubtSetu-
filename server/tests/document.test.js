import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import app from "../src/app.js";
import { User } from "../src/models/User.js";
import { Document } from "../src/models/Document.js";
import { DocumentChunk } from "../src/models/DocumentChunk.js";
import { validatePdfSignature, extractPdfContent, extractHeadingsFromText } from "../src/services/pdfService.js";
import { chunkDocumentPages, estimateTokens } from "../src/services/chunkingService.js";
import { generateEmbedding, generateDeterministicEmbedding } from "../src/services/embeddingService.js";
import { extractSyllabusHierarchy } from "../src/services/syllabusService.js";
import { searchSimilarChunks, calculateCosineSimilarity } from "../src/services/vectorService.js";
import { processDocumentIngestion, reprocessDocument } from "../src/services/ingestionService.js";
import { TokenService } from "../src/services/tokenService.js";

/**
 * Creates an authentic minimal 1-page valid PDF buffer.
 */
function createValidPdfBuffer(customText = "Unit 1: Quantum Mechanics and Wave Nature") {
  const content = `BT /F1 12 Tf 72 712 Td (${customText}) Tj ET`;
  const stream = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  const pdfString = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >> endobj
4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
5 0 obj
${stream}
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000244 00000 n 
0000000333 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
${400 + stream.length}
%%EOF`;
  return Buffer.from(pdfString, "utf-8");
}

describe("Phase 3: Intelligent PDF Processing & Vector Search Suite", () => {
  let userA;
  let userB;
  let tokenA;
  let tokenB;

  beforeEach(async () => {
    userA = await User.create({
      fullName: "Student Alpha",
      email: "alpha@example.com",
      passwordHash: "hashed_pwd_alpha",
      role: "STUDENT"
    });

    userB = await User.create({
      fullName: "Student Beta",
      email: "beta@example.com",
      passwordHash: "hashed_pwd_beta",
      role: "STUDENT"
    });

    tokenA = TokenService.generateAccessToken(userA);
    tokenB = TokenService.generateAccessToken(userB);
  });

  // Scenario 1: Valid PDF Upload
  it("Scenario 1: should upload a valid PDF and return HTTP 201 with document metadata", async () => {
    const pdfBuffer = createValidPdfBuffer("Unit 1: Introduction to Calculus and Real Analysis");

    const res = await request(app)
      .post("/api/documents/upload")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("file", pdfBuffer, "calculus_syllabus.pdf")
      .field("title", "Calculus Syllabus")
      .field("documentType", "SYLLABUS");

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.document.title).toBe("Calculus Syllabus");
    expect(res.body.data.document.originalFileName).toBe("calculus_syllabus.pdf");
    expect(res.body.data.document.processingStatus).toBe("UPLOADED");
  });

  // Scenario 2: Non-PDF File Rejection
  it("Scenario 2: should reject non-PDF file upload (e.g. .txt) with HTTP 400", async () => {
    const textBuffer = Buffer.from("This is plain text not a pdf.", "utf-8");

    const res = await request(app)
      .post("/api/documents/upload")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("file", textBuffer, "notes.txt")
      .field("title", "Notes");

    expect(res.status).toBe(400);
  });

  // Scenario 3: Disguised Magic-Byte Fake PDF Rejection
  it("Scenario 3: should reject disguised non-PDF file named .pdf that fails magic byte verification", async () => {
    const fakeBuffer = Buffer.from("NOT_A_REAL_PDF_JUST_RANDOM_TEXT", "utf-8");

    const res = await request(app)
      .post("/api/documents/upload")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("file", fakeBuffer, "malicious.pdf")
      .field("title", "Fake PDF");

    expect(res.status).toBe(400);
    expect(res.body.title).toContain("Invalid PDF Signature");
  });

  // Scenario 4: Oversized PDF Rejection
  it("Scenario 4: should reject oversized PDF exceeding maximum threshold", async () => {
    // Generate buffer exceeding limit (Multer configured with 25MB, test signature validator)
    const largeBuffer = Buffer.alloc(26 * 1024 * 1024);
    largeBuffer.write("%PDF-1.4", 0);

    const res = await request(app)
      .post("/api/documents/upload")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("file", largeBuffer, "huge_file.pdf");

    expect(res.status).toBe(400); // Multer limits error caught by centralized handler as bad request
  });

  // Scenario 5: SHA-256 Duplicate Detection
  it("Scenario 5: should reject duplicate upload of identical document for same user with HTTP 409", async () => {
    const pdfBuffer = createValidPdfBuffer("Physics Chapter 1 Electrostatics");

    const firstUpload = await request(app)
      .post("/api/documents/upload")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("file", pdfBuffer, "physics.pdf")
      .field("title", "Physics Original");

    expect(firstUpload.status).toBe(201);

    const duplicateUpload = await request(app)
      .post("/api/documents/upload")
      .set("Authorization", `Bearer ${tokenA}`)
      .attach("file", pdfBuffer, "physics_duplicate.pdf")
      .field("title", "Physics Duplicate");

    expect(duplicateUpload.status).toBe(409);
    expect(duplicateUpload.body.title).toBe("Duplicate Document");
  });

  // Scenario 6: Page-by-Page Text Extraction
  it("Scenario 6: should extract page numbers, text, and headings from valid PDF", async () => {
    const textContent = "Unit 1: Thermodynamics\nChapter 1: Heat Transfer\n" + "Thermodynamics is the branch of physics that deals with heat, work, and temperature, and their relation to energy and radiation. ".repeat(3);
    const pdfBuffer = createValidPdfBuffer(textContent);
    const extracted = await extractPdfContent(pdfBuffer);

    expect(extracted.totalPages).toBe(1);
    expect(extracted.pages.length).toBe(1);
    expect(extracted.pages[0].pageNumber).toBe(1);
    expect(extracted.fullText).toContain("Thermodynamics");
  });

  // Scenario 7: Corrupted PDF Rejection
  it("Scenario 7: should throw descriptive error on corrupted PDF buffer", async () => {
    const corruptBuffer = Buffer.from("%PDF-corrupted_data_without_catalog_or_xref", "utf-8");

    await expect(extractPdfContent(corruptBuffer)).rejects.toThrow();
  });

  // Scenario 8: OCR Fallback Trigger on Low Text Density
  it("Scenario 8: should detect low text density and mark isScanned flag", async () => {
    // PDF with almost no text produces low characters per page
    const minimalPdf = createValidPdfBuffer("X");
    const result = await extractPdfContent(minimalPdf);

    expect(result.textDensity).toBeLessThan(100);
    expect(result.isScanned).toBe(true);
  });

  // Scenario 9: Syllabus JSON Extraction & Schema Validation
  it("Scenario 9: should parse syllabus hierarchy into valid JSON conforming to units/chapters/topics schema", async () => {
    const text = `
Unit 1: Optics and Wave Nature
Chapter 1: Reflection and Refraction
- Snell's Law
- Total Internal Reflection
- Lens Maker's Formula
Chapter 2: Wave Optics
- Young's Double Slit Experiment
- Diffraction of Light
Unit 2: Modern Physics
Chapter 3: Dual Nature of Matter
- Photoelectric Effect
- de Broglie Wavelength
`;
    const syllabus = await extractSyllabusHierarchy(text, "Physics Class 12");

    expect(syllabus.documentTitle).toBe("Physics Class 12");
    expect(syllabus.units.length).toBeGreaterThanOrEqual(1);
    expect(syllabus.units[0].unitNumber).toBe(1);
    expect(syllabus.units[0].chapters[0].chapterTitle).toContain("Reflection");
    expect(syllabus.units[0].chapters[0].topics.length).toBeGreaterThanOrEqual(1);
  });

  // Scenario 10: Semantic Chunking Boundaries
  it("Scenario 10: should partition text into semantic chunks with target size and overlap", () => {
    const longParagraph = "Quantum entanglement is a phenomenon where particles share quantum states. ".repeat(60);
    const pages = [
      {
        pageNumber: 1,
        text: `Unit 1: Quantum Information\n\n${longParagraph}`,
        headings: ["Unit 1: Quantum Information"]
      },
      {
        pageNumber: 2,
        text: `Chapter 2: Bell Inequalities\n\n${longParagraph}`,
        headings: ["Chapter 2: Bell Inequalities"]
      }
    ];

    const chunks = chunkDocumentPages(pages);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.tokenCount).toBeGreaterThanOrEqual(10);
      expect(chunk.text.length).toBeGreaterThan(50);
    }
  });

  // Scenario 11: Page Start/End Stamp Preservation
  it("Scenario 11: should preserve pageStart, pageEnd, and heading metadata in chunks", () => {
    const pages = [
      {
        pageNumber: 1,
        text: "Unit 1: Mechanics\n\nKinematics equations govern projectile motion in two dimensions.",
        headings: ["Unit 1: Mechanics"]
      },
      {
        pageNumber: 2,
        text: "Chapter 2: Dynamics\n\nNewton's second law defines force as the rate of change of momentum.",
        headings: ["Chapter 2: Dynamics"]
      }
    ];

    const chunks = chunkDocumentPages(pages);

    expect(chunks[0].pageStart).toBe(1);
    expect(chunks[0].heading).toBe("Unit 1: Mechanics");
  });

  // Scenario 12: Embedding 768-Dimension Validation
  it("Scenario 12: should generate normalized embedding vectors with exactly 768 dimensions", async () => {
    const embedding = await generateEmbedding("What is the second law of thermodynamics?");

    expect(Array.isArray(embedding)).toBe(true);
    expect(embedding.length).toBe(768);

    // Verify L2 norm is approximately 1.0
    const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    expect(Math.abs(norm - 1.0)).toBeLessThan(0.01);
  });

  // Scenario 13: Atlas Vector Search Compound Isolation
  it("Scenario 13: should isolate vector search results strictly to the requesting user", async () => {
    const docA = await Document.create({
      userId: userA._id,
      title: "Doc Alpha",
      originalFileName: "alpha.pdf",
      fileSize: 1024,
      fileSha256: "hash_a",
      storageKey: "/tmp/a.pdf"
    });

    const docB = await Document.create({
      userId: userB._id,
      title: "Doc Beta",
      originalFileName: "beta.pdf",
      fileSize: 1024,
      fileSha256: "hash_b",
      storageKey: "/tmp/b.pdf"
    });

    const vecA = generateDeterministicEmbedding("Special theory of relativity and time dilation");
    const vecB = generateDeterministicEmbedding("Photosynthesis in green plants and chloroplasts");

    await DocumentChunk.create({
      userId: userA._id,
      documentId: docA._id,
      pageNumber: 1,
      pageStart: 1,
      pageEnd: 1,
      chunkIndex: 0,
      text: "Relativity shows that time slows down at speeds approaching the speed of light.",
      tokenCount: 15,
      embedding: vecA
    });

    await DocumentChunk.create({
      userId: userB._id,
      documentId: docB._id,
      pageNumber: 1,
      pageStart: 1,
      pageEnd: 1,
      chunkIndex: 0,
      text: "Plants convert carbon dioxide and water into glucose and oxygen using sunlight.",
      tokenCount: 15,
      embedding: vecB
    });

    // User A queries for biology/plants
    const resultsForUserA = await searchSimilarChunks({
      userId: userA._id,
      queryText: "chloroplasts and photosynthesis",
      limit: 5,
      minScore: 0.0
    });

    // Even though User B's chunk is about photosynthesis, User A MUST NOT receive User B's chunk!
    for (const res of resultsForUserA) {
      expect(res.chunk.userId.toString()).toBe(userA._id.toString());
    }
  });

  // Scenario 14: Cross-User Document Isolation
  it("Scenario 14: should prevent User B from accessing or viewing User A's document", async () => {
    const docA = await Document.create({
      userId: userA._id,
      title: "Confidential Syllabus Alpha",
      originalFileName: "confidential_alpha.pdf",
      fileSize: 2048,
      fileSha256: "sha_confidential_a",
      storageKey: "/tmp/confidential_a.pdf"
    });

    const res = await request(app)
      .get(`/api/documents/${docA._id}`)
      .set("Authorization", `Bearer ${tokenB}`);

    expect(res.status).toBe(404);
  });

  // Scenario 15: Reprocess Failed Job Retry
  it("Scenario 15: should allow reprocessing a failed document and increment retry count", async () => {
    const doc = await Document.create({
      userId: userA._id,
      title: "Failed Exam Paper",
      originalFileName: "exam.pdf",
      fileSize: 4096,
      fileSha256: "sha_failed_exam",
      storageKey: "/tmp/exam.pdf",
      processingStatus: "FAILED",
      processingError: "Simulated extraction timeout",
      retryCount: 0
    });

    const res = await request(app)
      .post(`/api/documents/${doc._id}/reprocess`)
      .set("Authorization", `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("VALIDATING");
    expect(res.body.data.retryCount).toBe(1);
  });

  // Scenario 16: Cascade Document Deletion
  it("Scenario 16: should cascade delete document and all its indexed chunks", async () => {
    const doc = await Document.create({
      userId: userA._id,
      title: "Document to Delete",
      originalFileName: "delete_me.pdf",
      fileSize: 2048,
      fileSha256: "sha_delete_me",
      storageKey: "/tmp/non_existent_file.pdf"
    });

    const vec = generateDeterministicEmbedding("Sample chunk embedding text");

    await DocumentChunk.create({
      userId: userA._id,
      documentId: doc._id,
      pageNumber: 1,
      pageStart: 1,
      pageEnd: 1,
      chunkIndex: 0,
      text: "This chunk must be cascade deleted when the parent document is deleted.",
      tokenCount: 14,
      embedding: vec
    });

    const deleteRes = await request(app)
      .delete(`/api/documents/${doc._id}`)
      .set("Authorization", `Bearer ${tokenA}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.deletedChunks).toBe(1);

    // Verify document and chunks are deleted
    const foundDoc = await Document.findOne({ _id: doc._id, userId: userA._id });
    const foundChunks = await DocumentChunk.find({ documentId: doc._id, userId: userA._id });

    expect(foundDoc).toBeNull();
    expect(foundChunks.length).toBe(0);
  });
});
