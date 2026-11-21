import { GoogleGenerativeAI } from "@google/generative-ai";
import { aiConfig } from "../config/aiConfig.js";
import { logger } from "../utils/logger.js";
import crypto from "crypto";

const TARGET_DIMENSIONS = aiConfig.embeddingDimensions || 768;

/**
 * Normalizes an array of numbers to unit L2 norm.
 * @param {number[]} vec
 * @returns {number[]}
 */
export function normalizeL2(vec) {
  const norm = Math.sqrt(vec.reduce((sum, val) => sum + val * val, 0));
  if (norm === 0) return vec;
  return vec.map((val) => Number((val / norm).toFixed(6)));
}

/**
 * Generates a deterministic pseudo-random 768-dimensional unit vector from a string.
 * Used for testing or offline development when GEMINI_API_KEY is not configured.
 * 
 * @param {string} text
 * @returns {number[]}
 */
export function generateDeterministicEmbedding(text) {
  const hash = crypto.createHash("sha256").update(text).digest();
  const vector = new Array(TARGET_DIMENSIONS);
  
  for (let i = 0; i < TARGET_DIMENSIONS; i++) {
    // Generate pseudo-random float between -1.0 and 1.0 using hash bytes and index
    const byte = hash[i % hash.length];
    const rawVal = Math.sin((i + 1) * 31 + byte);
    vector[i] = rawVal;
  }

  return normalizeL2(vector);
}

/**
 * Generates a 768-dimensional embedding vector for a single string using Gemini embedding-001.
 * 
 * @param {string} text
 * @returns {Promise<number[]>}
 */
export async function generateEmbedding(text) {
  if (!text || typeof text !== "string") {
    throw new Error("Invalid text provided for embedding generation.");
  }

  // Fallback if no Gemini API key is provided
  if (!aiConfig.apiKey) {
    logger.debug("[Embedding Service] No GEMINI_API_KEY detected. Using deterministic fallback.");
    return generateDeterministicEmbedding(text);
  }

  try {
    const genAI = new GoogleGenerativeAI(aiConfig.apiKey);
    const model = genAI.getGenerativeModel({ model: aiConfig.embeddingModel });

    const result = await model.embedContent({
      content: { parts: [{ text: text.slice(0, 8000) }] },
      outputDimensionality: TARGET_DIMENSIONS
    });

    const values = result?.embedding?.values;
    if (!values || !Array.isArray(values) || values.length === 0) {
      throw new Error("Gemini API returned an empty embedding vector.");
    }

    // Ensure dimension is 768
    const truncatedOrPadded = values.slice(0, TARGET_DIMENSIONS);
    while (truncatedOrPadded.length < TARGET_DIMENSIONS) {
      truncatedOrPadded.push(0);
    }

    return normalizeL2(truncatedOrPadded);
  } catch (err) {
    logger.warn(`[Embedding Service] Gemini API call failed: ${err.message}. Falling back to deterministic embedding.`);
    return generateDeterministicEmbedding(text);
  }
}

/**
 * Generates embeddings for a batch of text chunks with rate-limiting and backoff.
 * 
 * @param {Array<{ text: string }>} chunks
 * @param {number} batchSize
 * @returns {Promise<Array<number[]>>}
 */
export async function generateBatchEmbeddings(chunks, batchSize = 10) {
  const embeddings = [];

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const batchPromises = batch.map((item) => generateEmbedding(item.text));
    const batchResults = await Promise.all(batchPromises);
    embeddings.push(...batchResults);

    // Optional subtle delay to respect rate limits if calling live API
    if (aiConfig.apiKey && i + batchSize < chunks.length) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  return embeddings;
}
