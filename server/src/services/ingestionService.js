import fs from "fs";
import { Document } from "../models/Document.js";
import { DocumentChunk } from "../models/DocumentChunk.js";
import { Subject } from "../models/Subject.js";
import { Topic } from "../models/Topic.js";
import { extractPdfContent, validatePdfSignature } from "./pdfService.js";
import { chunkDocumentPages } from "./chunkingService.js";
import { generateBatchEmbeddings } from "./embeddingService.js";
import { extractSyllabusHierarchy } from "./syllabusService.js";
import { logger } from "../utils/logger.js";

/**
 * Appends a structured log entry and updates progress percentage on the document.
 * 
 * @param {Object} document
 * @param {string} stage
 * @param {string} message
 * @param {number} progress
 */
async function recordStageProgress(document, stage, message, progress) {
  document.processingStatus = stage;
  document.processingProgress = Math.min(100, Math.max(0, progress));
  document.processingLogs.push({
    stage,
    message,
    timestamp: new Date()
  });
  await document.save();
}

/**
 * Executes the complete 8-stage document ingestion pipeline.
 * 
 * @param {string} documentId
 * @param {string} userId
 * @param {Buffer} [fileBuffer]
 * @returns {Promise<Object>}
 */
export async function processDocumentIngestion(documentId, userId, fileBuffer = null) {
  const document = await Document.findOne({ _id: documentId, userId });
  if (!document) {
    throw new Error(`Document not found: ${documentId}`);
  }

  try {
    // Stage 1: VALIDATING
    await recordStageProgress(document, "VALIDATING", "Validating PDF headers and cryptographic integrity...", 10);

    let buffer = fileBuffer;
    if (!buffer) {
      if (fs.existsSync(document.storageKey)) {
        buffer = fs.readFileSync(document.storageKey);
      } else {
        throw new Error(`File buffer not available at path: ${document.storageKey}`);
      }
    }

    const validation = validatePdfSignature(buffer);
    if (!validation.isValid) {
      throw new Error(validation.error);
    }

    // Stage 2: EXTRACTING
    await recordStageProgress(document, "EXTRACTING", "Extracting plain text, page coordinates, and outline...", 25);
    const pdfData = await extractPdfContent(buffer);

    document.totalPages = pdfData.totalPages;
    document.textDensity = pdfData.textDensity;
    document.isScanned = pdfData.isScanned;
    document.ocrEngineUsed = pdfData.ocrEngineUsed;

    // Stage 3: OCR_REQUIRED (if scanned)
    if (pdfData.isScanned) {
      await recordStageProgress(
        document,
        "OCR_REQUIRED",
        `Low text density detected (${pdfData.textDensity} chars/page). Tesseract OCR executed.`,
        35
      );
    }

    // Stage 4: SYLLABUS_ANALYSIS
    await recordStageProgress(document, "SYLLABUS_ANALYSIS", "Extracting structured syllabus hierarchy and topics...", 50);
    const syllabus = await extractSyllabusHierarchy(pdfData.fullText, document.title);
    document.extractedSyllabus = syllabus;

    // Optional Subject & Topic Auto-Linking
    let targetSubjectId = document.subjectId;
    if (!targetSubjectId && syllabus.subject) {
      let subject = await Subject.findOne({ userId, name: syllabus.subject.trim() });
      if (!subject) {
        subject = await Subject.create({
          userId,
          name: syllabus.subject.trim(),
          code: syllabus.subject.slice(0, 8).toUpperCase()
        });
      }
      targetSubjectId = subject._id;
      document.subjectId = targetSubjectId;
    }

    // Stage 5: CHUNKING
    await recordStageProgress(document, "CHUNKING", "Partitioning document into semantic 600-token chunks with 100-token overlap...", 65);
    const rawChunks = chunkDocumentPages(pdfData.pages);
    if (rawChunks.length === 0) {
      throw new Error("Unable to create semantic chunks. Document contains no readable text.");
    }

    // Stage 6: EMBEDDING
    await recordStageProgress(
      document,
      "EMBEDDING",
      `Generating 768-dimensional embeddings for ${rawChunks.length} chunks via Gemini...`,
      80
    );
    const embeddings = await generateBatchEmbeddings(rawChunks);

    // Stage 7: INDEXING
    await recordStageProgress(document, "INDEXING", "Persisting vector embeddings and metadata to database...", 95);

    // Remove any pre-existing chunks for idempotency / re-runs
    await DocumentChunk.deleteMany({ documentId: document._id, userId });

    const chunkDocs = rawChunks.map((chunk, idx) => ({
      userId,
      documentId: document._id,
      subjectId: targetSubjectId,
      pageNumber: chunk.pageStart,
      pageStart: chunk.pageStart,
      pageEnd: chunk.pageEnd,
      chunkIndex: chunk.chunkIndex,
      text: chunk.text,
      tokenCount: chunk.tokenCount,
      embedding: embeddings[idx],
      heading: chunk.heading,
      metadata: new Map(Object.entries(chunk.metadata || {}))
    }));

    await DocumentChunk.insertMany(chunkDocs);
    document.totalChunks = chunkDocs.length;

    // Stage 8: COMPLETED
    await recordStageProgress(
      document,
      "COMPLETED",
      `Ingestion completed successfully. ${chunkDocs.length} chunks indexed.`,
      100
    );

    return document;
  } catch (err) {
    logger.error(`[Ingestion Service] Failed to process document ${documentId}: ${err.message}`);
    document.processingStatus = "FAILED";
    document.processingError = err.message;
    document.processingLogs.push({
      stage: "FAILED",
      message: `Ingestion failed: ${err.message}`,
      timestamp: new Date()
    });
    await document.save();
    throw err;
  }
}

/**
 * Reprocesses a failed or modified document from scratch.
 * 
 * @param {string} documentId
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function reprocessDocument(documentId, userId) {
  const document = await Document.findOne({ _id: documentId, userId });
  if (!document) {
    throw new Error("Document not found or unauthorized.");
  }

  document.retryCount = (document.retryCount || 0) + 1;
  document.processingStatus = "VALIDATING";
  document.processingProgress = 0;
  document.processingError = undefined;
  document.processingLogs.push({
    stage: "REPROCESS_INITIATED",
    message: `Reprocessing initiated (attempt ${document.retryCount}).`,
    timestamp: new Date()
  });
  await document.save();

  // Delete previous chunks
  await DocumentChunk.deleteMany({ documentId: document._id, userId });

  // Trigger processing asynchronously or immediately
  return processDocumentIngestion(documentId, userId);
}
