import mongoose from "mongoose";
import { DocumentChunk } from "../models/DocumentChunk.js";
import { Document } from "../models/Document.js";
import { generateEmbedding, normalizeL2 } from "./embeddingService.js";
import { logger } from "../utils/logger.js";

/**
 * Calculates cosine similarity between two numeric vectors.
 * 
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number}
 */
export function calculateCosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) return 0;
  return Number((dotProduct / denominator).toFixed(4));
}

/**
 * Searches document chunks using MongoDB Atlas $vectorSearch or in-memory cosine fallback.
 * Strictly enforces compound tenant isolation on userId.
 * 
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} [params.queryText]
 * @param {number[]} [params.queryEmbedding]
 * @param {string} [params.documentId]
 * @param {string} [params.subjectId]
 * @param {string} [params.topicId]
 * @param {number} [params.limit=5]
 * @param {number} [params.minScore=0.5]
 * @returns {Promise<Array<{ chunk: Object, score: number }>>}
 */
export async function searchSimilarChunks({
  userId,
  queryText,
  queryEmbedding,
  documentId,
  subjectId,
  topicId,
  limit = 5,
  minScore = 0.4
}) {
  if (!userId) {
    throw new Error("UserId is strictly required for vector search isolation.");
  }

  let vector = queryEmbedding;
  if (!vector && queryText) {
    vector = await generateEmbedding(queryText);
  }

  if (!vector || vector.length !== 768) {
    throw new Error("A valid 768-dimensional embedding vector is required.");
  }

  // Ensure unit norm
  vector = normalizeL2(vector);

  const userObjectId = new mongoose.Types.ObjectId(userId);

  // Attempt Atlas $vectorSearch pipeline first
  try {
    const filter = {
      userId: { $eq: userObjectId },
      isArchived: { $eq: false }
    };
    if (documentId) filter.documentId = { $eq: new mongoose.Types.ObjectId(documentId) };
    if (subjectId) filter.subjectId = { $eq: new mongoose.Types.ObjectId(subjectId) };
    if (topicId) filter.topicId = { $eq: new mongoose.Types.ObjectId(topicId) };

    const pipeline = [
      {
        $vectorSearch: {
          index: "vector_index",
          path: "embedding",
          queryVector: vector,
          numCandidates: Math.max(limit * 10, 50),
          limit,
          filter
        }
      },
      {
        $project: {
          text: 1,
          pageNumber: 1,
          pageStart: 1,
          pageEnd: 1,
          heading: 1,
          documentId: 1,
          subjectId: 1,
          topicId: 1,
          tokenCount: 1,
          metadata: 1,
          score: { $meta: "vectorSearchScore" }
        }
      }
    ];

    const atlasResults = await DocumentChunk.aggregate(pipeline);
    if (atlasResults && atlasResults.length > 0) {
      return atlasResults.map((res) => ({
        chunk: res,
        score: res.score || 1.0
      }));
    }
  } catch (atlasErr) {
    // Atlas Vector Search is only available on MongoDB Atlas clusters with search indexes.
    // Fall back gracefully to in-memory cosine ranking on candidate documents.
    logger.debug(`[Vector Service] Atlas $vectorSearch unavailable (${atlasErr.message}). Using cosine fallback.`);
  }

  // In-Memory Cosine Fallback (Local DB / Tests / Standalone Mongo)
  const candidateQuery = {
    userId: userObjectId,
    isArchived: false
  };

  if (documentId) candidateQuery.documentId = documentId;
  if (subjectId) candidateQuery.subjectId = subjectId;
  if (topicId) candidateQuery.topicId = topicId;

  const candidates = await DocumentChunk.find(candidateQuery).lean();

  const scoredCandidates = candidates
    .map((candidate) => {
      const score = calculateCosineSimilarity(vector, candidate.embedding);
      return {
        chunk: candidate,
        score
      };
    })
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scoredCandidates;
}
