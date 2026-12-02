import { env } from "./env.js";

/**
 * Centralized Gemini AI Configuration
 */
export const aiConfig = {
  apiKey: env.isTest ? "" : env.ai.apiKey,
  socraticModelName: env.ai.socraticModel,
  syllabusParserModelName: env.ai.syllabusParserModel,
  embeddingModel: env.ai.embeddingModel,
  embeddingDimensions: env.ai.embeddingDimensions,
  defaultTemperature: 0.2,
  maxOutputTokens: 1200
};
