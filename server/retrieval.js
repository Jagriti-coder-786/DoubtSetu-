// Hybrid semantic + lexical retrieval helpers.
import { cosineSimilarity, retrieve } from './learning.js';
import { embedTexts } from './ai.js';

export function cosine(a, b) {
  return cosineSimilarity(a, b);
}

export function hybridRank(chunks, query, vector, limit = 12) {
  return retrieve(chunks, query, limit, vector);
}

export async function embed(texts, taskType = 'RETRIEVAL_DOCUMENT') {
  const model = (
    process.env.GEMINI_MODEL_EMBEDDING ||
    process.env.GEMINI_EMBEDDING_MODEL ||
    ''
  ).replace(/^models\//, '');
  if (!model || !process.env.GEMINI_API_KEY) return null;
  return embedTexts(texts, taskType);
}
