import { GoogleGenerativeAI } from "@google/generative-ai";
import { aiConfig } from "../config/aiConfig.js";
import { logger } from "../utils/logger.js";
import crypto from "crypto";

const TARGET_DIMENSIONS = aiConfig.embeddingDimensions || 768;

const STOP_WORDS = new Set([
  "the", "and", "that", "this", "with", "from", "for", "are", "was",
  "were", "been", "have", "has", "had", "what", "which", "who", "whom",
  "whose", "when", "where", "why", "how", "all", "any", "both", "each",
  "few", "more", "most", "other", "some", "such", "than", "too", "very",
  "can", "will", "just", "should", "now", "unit", "explain"
]);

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
 * Generates a deterministic semantic feature-hashing 768-dimensional unit vector from a string.
 * Used for testing or offline development when GEMINI_API_KEY is not configured.
 * Words that match across query and documents activate shared dimensions to model cosine similarity.
 * 
 * @param {string} text
 * @returns {number[]}
 */
export function generateDeterministicEmbedding(text) {
  const words = (text || "")
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));

  const vector = new Array(TARGET_DIMENSIONS).fill(0);

  if (words.length === 0) {
    for (let i = 0; i < TARGET_DIMENSIONS; i++) {
      vector[i] = Math.sin((i + 1) * 31);
    }
    return normalizeL2(vector);
  }

  for (const word of words) {
    const hash = crypto.createHash("md5").update(word).digest();
    for (let j = 0; j < 2; j++) {
      const idx = (hash.readUInt16BE(j * 2) + j * 97) % TARGET_DIMENSIONS;
      const sign = hash[j] % 2 === 0 ? 1 : -1;
      vector[idx] += sign * (1 + hash[j] / 255);
    }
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
