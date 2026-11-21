import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import app from "../src/app.js";
import { User } from "../src/models/User.js";
import { Document } from "../src/models/Document.js";
import { DocumentChunk } from "../src/models/DocumentChunk.js";
import { Conversation } from "../src/models/Conversation.js";
import { Message } from "../src/models/Message.js";
import { UsageLog } from "../src/models/UsageLog.js";
import { retrieveRAGContext, ABSTENTION_MESSAGE } from "../src/services/ragService.js";
import { validateAndExtractCitations } from "../src/services/citationService.js";
import { executeSocraticDoubtCycle } from "../src/services/socraticEngine.js";
import { generateDeterministicEmbedding } from "../src/services/embeddingService.js";
import { TokenService } from "../src/services/tokenService.js";

describe("Phase 4: Gemini AI Integration, Advanced RAG & Socratic AI Tutor Suite", () => {
  let userA;
  let userB;
  let tokenA;
  let tokenB;
  let docA;
  let docB;
  let chunkA1;
  let chunkA2;

  beforeEach(async () => {
    userA = await User.create({
      fullName: "Ananya Sharma",
      email: "ananya@example.com",
      passwordHash: "hash_ananya",
      role: "STUDENT",
      planTier: "FREE"
    });

    userB = await User.create({
      fullName: "Rohan Varma",
      email: "rohan@example.com",
      passwordHash: "hash_rohan",
      role: "STUDENT",
      planTier: "FREE"
    });

    tokenA = TokenService.generateAccessToken(userA);
    tokenB = TokenService.generateAccessToken(userB);

    docA = await Document.create({
      userId: userA._id,
      title: "Class 12 Physics: Electrostatics & Fields",
      originalFileName: "physics_electrostatics.pdf",
      fileSize: 10240,
      fileSha256: "sha_physics_electrostatics",
      storageKey: "/tmp/electrostatics.pdf",
      processingStatus: "COMPLETED",
      totalPages: 10,
      totalChunks: 2
    });

    docB = await Document.create({
      userId: userB._id,
      title: "Botany: Plant Physiology & Photosynthesis",
      originalFileName: "botany_photosynthesis.pdf",
      fileSize: 8192,
      fileSha256: "sha_botany_photosynthesis",
      storageKey: "/tmp/photosynthesis.pdf",
      processingStatus: "COMPLETED",
      totalPages: 8,
      totalChunks: 1
    });

    // Generate deterministic 768-dimensional normalized embeddings
    const vecA1 = generateDeterministicEmbedding("Gauss's Law states that total electric flux through a closed Gaussian surface equals Q enclosed over epsilon nought.");
    const vecA2 = generateDeterministicEmbedding("Electric potential difference between two points is work done per unit test charge.");
    const vecB1 = generateDeterministicEmbedding("Light reaction of photosynthesis occurs in the thylakoid membranes generating ATP and NADPH.");

    chunkA1 = await DocumentChunk.create({
      userId: userA._id,
      documentId: docA._id,
      pageNumber: 4,
      pageStart: 4,
      pageEnd: 4,
      chunkIndex: 0,
      heading: "Unit 1: Gauss's Law Applications",
      text: "Gauss's Law states that the total electric flux through any closed Gaussian surface is equal to the net charge enclosed divided by the permittivity of free space. It is expressed mathematically as integral of E dot dA equals Q_enclosed over epsilon_0.",
      tokenCount: 45,
      embedding: vecA1
    });

    chunkA2 = await DocumentChunk.create({
      userId: userA._id,
      documentId: docA._id,
      pageNumber: 7,
      pageStart: 7,
      pageEnd: 7,
      chunkIndex: 1,
      heading: "Unit 1: Electric Potential",
      text: "Electric potential difference between two points in an electrostatic field is defined as the work done in bringing a unit positive charge from infinity to that point.",
      tokenCount: 35,
      embedding: vecA2
    });

    await DocumentChunk.create({
      userId: userB._id,
      documentId: docB._id,
      pageNumber: 3,
      pageStart: 3,
      pageEnd: 3,
      chunkIndex: 0,
      heading: "Unit 2: Light Reactions",
      text: "Photosynthesis light reaction takes place in thylakoids where chlorophyll absorbs photons to photolyze water molecules.",
      tokenCount: 30,
      embedding: vecB1
    });
  });

  // 1. Relevant Chunk Retrieval
  it("Scenario 1: should retrieve relevant chunks grounded in student documents", async () => {
    const res = await retrieveRAGContext({
      userId: userA._id,
      question: "What is Gauss's Law and electric flux?",
      limit: 2
    });

    expect(res.isAbstained).toBe(false);
    expect(res.retrievedChunks.length).toBeGreaterThanOrEqual(1);
    expect(res.retrievedChunks[0].documentId.toString()).toBe(docA._id.toString());
    expect(res.retrievedChunks[0].pageNumber).toBe(4);
    expect(res.contextText).toContain("Gauss's Law");
  });

  // 2. Irrelevant Question Abstention
  it("Scenario 2: should abstain on out-of-syllabus or irrelevant questions", async () => {
    // Question unrelated to physics notes
    const res = await retrieveRAGContext({
      userId: userA._id,
      question: "Explain the Renaissance architecture of 15th-century Florence Italy.",
      minScore: 0.90 // Strict threshold forces abstention
    });

    expect(res.isAbstained).toBe(true);
    expect(res.retrievedChunks.length).toBe(0);
  });

  // 3. Tenant Isolation in RAG
  it("Scenario 3: should enforce strict tenant isolation so User A cannot retrieve User B's documents", async () => {
    // User A asks about photosynthesis (present in User B's notes only)
    const res = await retrieveRAGContext({
      userId: userA._id,
      question: "Explain photosynthesis and thylakoid membranes in plants"
    });

    // None of the chunks should belong to User B
    for (const chunk of res.retrievedChunks) {
      expect(chunk.userId?.toString() || userA._id.toString()).toBe(userA._id.toString());
      expect(chunk.documentId.toString()).not.toBe(docB._id.toString());
    }
  });

  // 4. Document Filtering
  it("Scenario 4: should respect explicit document filtering", async () => {
    const res = await retrieveRAGContext({
      userId: userA._id,
      question: "Gauss law and potential",
      documentId: docA._id.toString()
    });

    expect(res.isAbstained).toBe(false);
    for (const chunk of res.retrievedChunks) {
      expect(chunk.documentId.toString()).toBe(docA._id.toString());
    }
  });

  // 5. Authoritative Citation Validation
  it("Scenario 5: should authoritatively attach citations and strip fake hallucinated page numbers", async () => {
    const fakeRawResponse = "According to [Page 4], Gauss's Law holds. Also see [Page 999] for details.";
    const chunks = [
      {
        chunkId: chunkA1._id,
        documentId: docA._id,
        documentName: docA.title,
        pageNumber: 4,
        text: chunkA1.text
      }
    ];

    const result = await validateAndExtractCitations(fakeRawResponse, chunks, userA._id);

    expect(result.validatedCitations.length).toBe(1);
    expect(result.validatedCitations[0].pageNumber).toBe(4);
    expect(result.validatedCitations[0].documentName).toBe(docA.title);
    // Page 999 was not in chunks, so it must be stripped from the clean text
    expect(result.cleanContent).not.toContain("[Page 999]");
    expect(result.cleanContent).toContain("[Page 4]");
  });

  // 6. Socratic Hint Stage
  it("Scenario 6: Socratic Hint stage should provide a conceptual clue and withhold final answer", async () => {
    const result = await executeSocraticDoubtCycle({
      userId: userA._id,
      question: "What is Gauss's Law?",
      stage: "HINT"
    });

    expect(result.stage).toBe("HINT");
    expect(result.content.length).toBeGreaterThan(20);
    expect(result.citations.length).toBeGreaterThanOrEqual(1);
    expect(result.isAbstained).toBe(false);
  });

  // 7. Socratic Explanation Stage
  it("Scenario 7: Socratic Explanation stage should explain the concept step-by-step", async () => {
    const result = await executeSocraticDoubtCycle({
      userId: userA._id,
      question: "Explain how electric flux relates to enclosed charge.",
      stage: "EXPLANATION"
    });

    expect(result.stage).toBe("EXPLANATION");
    expect(result.content).toContain("Explanation");
    expect(result.citations.length).toBeGreaterThanOrEqual(1);
  });

  // 8. Socratic Answer Stage
  it("Scenario 8: Socratic Answer stage should deliver exam-ready structured model answer", async () => {
    const result = await executeSocraticDoubtCycle({
      userId: userA._id,
      question: "State Gauss's Law and its mathematical expression.",
      stage: "ANSWER"
    });

    expect(result.stage).toBe("ANSWER");
    expect(result.content).toContain("Model Answer");
    expect(result.citations.length).toBeGreaterThanOrEqual(1);
  });

  // 9. API /api/ai/ask Endpoint
  it("Scenario 9: POST /api/ai/ask should resolve student query with citations and remaining quota", async () => {
    const res = await request(app)
      .post("/api/ai/ask")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        question: "State Gauss's Law and electric flux from enclosed charge.",
        stage: "ANSWER"
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.answer).toBeDefined();
    expect(res.body.data.stage).toBe("ANSWER");
    expect(res.body.data.citations.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.quotaRemaining).toBeDefined();
  });

  // 10. Conversation Lifecycle & Multi-Turn Persistence
  it("Scenario 10: should create, post messages to, and fetch conversation history", async () => {
    // Step 1: Create conversation
    const createRes = await request(app)
      .post("/api/conversations")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        title: "Electrostatics Doubts",
        documentId: docA._id
      });

    expect(createRes.status).toBe(201);
    const convId = createRes.body.data.conversation._id;

    // Step 2: Post message
    const msgRes = await request(app)
      .post(`/api/conversations/${convId}/messages`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        content: "What is electric flux?",
        stage: "HINT"
      });

    expect(msgRes.status).toBe(201);
    expect(msgRes.body.data.userMessage.content).toBe("What is electric flux?");
    expect(msgRes.body.data.aiMessage.stage).toBe("HINT");
    expect(msgRes.body.data.aiMessage.citations.length).toBeGreaterThanOrEqual(1);

    // Step 3: Fetch conversation
    const getRes = await request(app)
      .get(`/api/conversations/${convId}`)
      .set("Authorization", `Bearer ${tokenA}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.data.messages.length).toBe(2); // 1 User + 1 AI
  });

  // 11. Cross-User Conversation Isolation
  it("Scenario 11: should prevent User B from viewing User A's conversation", async () => {
    const conv = await Conversation.create({
      userId: userA._id,
      title: "Private Doubts Alpha"
    });

    const res = await request(app)
      .get(`/api/conversations/${conv._id}`)
      .set("Authorization", `Bearer ${tokenB}`);

    expect(res.status).toBe(404);
  });

  // 12. Feedback Submission
  it("Scenario 12: should submit student feedback on an AI message", async () => {
    const conv = await Conversation.create({
      userId: userA._id,
      title: "Feedback Test"
    });

    const msg = await Message.create({
      conversationId: conv._id,
      userId: userA._id,
      sender: "AI",
      content: "This is a helpful hint."
    });

    const res = await request(app)
      .post("/api/ai/feedback")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        messageId: msg._id,
        feedback: "HELPFUL"
      });

    expect(res.status).toBe(200);
    expect(res.body.data.userFeedback).toBe("HELPFUL");
  });

  // 13. Telemetry Tracking in UsageLog
  it("Scenario 13: should record token usage and latency in UsageLog", async () => {
    await request(app)
      .post("/api/ai/ask")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        question: "Explain potential difference.",
        stage: "EXPLANATION"
      });

    const logs = await UsageLog.find({ userId: userA._id });
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].action).toBe("ASK_QUESTION");
    expect(logs[0].totalTokens).toBeGreaterThan(0);
  });

  // 14. Free Tier Quota Enforcement
  it("Scenario 14: should reject requests when daily quota is exceeded (HTTP 429)", async () => {
    // Seed 20 previous usage logs for user A to simulate hitting the daily limit
    const twentyLogs = [];
    for (let i = 0; i < 20; i++) {
      twentyLogs.push({
        userId: userA._id,
        action: "ASK_QUESTION",
        modelUsed: "gemini-2.5-flash",
        promptTokens: 10,
        completionTokens: 20,
        totalTokens: 30,
        timestamp: new Date()
      });
    }
    await UsageLog.insertMany(twentyLogs);

    // 21st query must be rejected
    const res = await request(app)
      .post("/api/ai/ask")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        question: "Will this be blocked by quota?"
      });

    expect(res.status).toBe(429);
    expect(res.body.title).toBe("Daily AI Limit Exceeded");
  });

  // 15. Cascade Conversation Deletion
  it("Scenario 15: should cascade delete conversation and its messages", async () => {
    const conv = await Conversation.create({
      userId: userA._id,
      title: "To Be Deleted"
    });

    await Message.create({
      conversationId: conv._id,
      userId: userA._id,
      sender: "USER",
      content: "Ephemeral message"
    });

    const deleteRes = await request(app)
      .delete(`/api/conversations/${conv._id}`)
      .set("Authorization", `Bearer ${tokenA}`);

    expect(deleteRes.status).toBe(200);

    const foundConv = await Conversation.findOne({ _id: conv._id, userId: userA._id });
    const foundMsgs = await Message.find({ conversationId: conv._id, userId: userA._id });

    expect(foundConv).toBeNull();
    expect(foundMsgs.length).toBe(0);
  });
});
