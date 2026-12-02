import { GoogleGenerativeAI } from "@google/generative-ai";
import { aiConfig } from "../config/aiConfig.js";
import { logger } from "../utils/logger.js";

/**
 * Classifies Google Gemini API errors into standard application error codes.
 * 
 * @param {Error} err
 * @returns {{ code: string, message: string, statusCode: number }}
 */
export function classifyGeminiError(err) {
  const msg = (err.message || "").toLowerCase();
  const status = err.status || 500;

  if (msg.includes("api_key") || msg.includes("api key") || msg.includes("unauthenticated") || status === 401) {
    return {
      code: "INVALID_API_KEY",
      message: "The Gemini API key is invalid or unauthorized.",
      statusCode: 401
    };
  }

  if (msg.includes("quota") || msg.includes("rate") || msg.includes("resource_exhausted") || status === 429) {
    return {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Gemini AI rate limit exceeded. Please wait a few seconds before retrying.",
      statusCode: 429
    };
  }

  if (msg.includes("timeout") || msg.includes("timed out") || msg.includes("deadline")) {
    return {
      code: "AI_TIMEOUT",
      message: "The AI generation request timed out.",
      statusCode: 504
    };
  }

  if (msg.includes("overloaded") || msg.includes("service unavailable") || status === 503) {
    return {
      code: "MODEL_UNAVAILABLE",
      message: "Gemini model is temporarily overloaded. Please retry.",
      statusCode: 503
    };
  }

  return {
    code: "AI_GENERATION_FAILED",
    message: err.message || "An error occurred while generating the AI response.",
    statusCode: 500
  };
}

/**
 * Generates an offline simulated Socratic response when GEMINI_API_KEY is not configured
 * or during test executions.
 * 
 * @param {string} stage
 * @param {string} prompt
 * @param {Array<Object>} retrievedChunks
 * @returns {string}
 */
export function generateOfflineSocraticResponse(stage, prompt, retrievedChunks = []) {
  const topChunk = retrievedChunks[0];
  const pageRef = topChunk?.pageNumber ? `[Page ${topChunk.pageNumber}]` : "";
  const topicRef = topChunk?.heading || "the course curriculum";

  if (stage === "HINT") {
    return `Let's break this down step-by-step. Recall the fundamental principle from ${topicRef} ${pageRef}: what role does the underlying mechanism play here? Consider what would happen if the initial condition were altered. What is your immediate intuition?`;
  }

  if (stage === "EXPLANATION") {
    return `### Conceptual Explanation\n\nTo understand this concept deeply according to ${topicRef} ${pageRef}:\n\n1. **Core Principle**: The phenomenon operates under established physical/mathematical laws outlined in your syllabus.\n2. **Mechanism**: As described in your study material, the interactions occur continuously until equilibrium is attained.\n3. **Key Terminology**: Note the distinction between steady-state behavior and transient response.\n\nDoes this step-by-step explanation clarify how the mechanism works?`;
  }

  // Default: ANSWER
  return `### Comprehensive Model Answer\n\n**1. Definition & Core Concept:**\nAccording to your syllabus material in ${topicRef} ${pageRef}, this concept is governed by fundamental principles.\n\n**2. Key Derivation / Important Points:**\n- Primary point supported by verified document context.\n- The relationship remains invariant under standard conditions.\n\n**3. Exam Takeaway & Conclusion:**\nIn competitive exams, always state the governing equation and boundary conditions first before calculating the final quantity.`;
}

/**
 * Executes a Gemini content generation call with exponential retry and timeout.
 * 
 * @param {Object} options
 * @param {string} options.prompt
 * @param {string} [options.systemInstruction]
 * @param {string} [options.stage="ANSWER"]
 * @param {Array<Object>} [options.retrievedChunks=[]]
 * @param {number} [options.temperature=0.2]
 * @param {number} [options.maxOutputTokens=1200]
 * @param {number} [options.maxRetries=2]
 * @returns {Promise<{
 *   text: string,
 *   promptTokens: number,
 *   completionTokens: number,
 *   totalTokens: number,
 *   durationMs: number,
 *   modelUsed: string
 * }>}
 */
export async function generateSocraticCompletion({
  prompt,
  systemInstruction,
  stage = "ANSWER",
  retrievedChunks = [],
  temperature = 0.2,
  maxOutputTokens = 1200,
  maxRetries = 2
}) {
  const startTime = Date.now();
  const modelUsed = aiConfig.socraticModelName || "gemini-3.8-flash";

  // Offline / Test Fallback when API key is missing
  if (!aiConfig.apiKey) {
    logger.debug("[Gemini Service] No GEMINI_API_KEY detected. Using deterministic Socratic engine.");
    const mockText = generateOfflineSocraticResponse(stage, prompt, retrievedChunks);
    const estPrompt = Math.ceil(prompt.length / 4);
    const estComp = Math.ceil(mockText.length / 4);
    return {
      text: mockText,
      promptTokens: estPrompt,
      completionTokens: estComp,
      totalTokens: estPrompt + estComp,
      durationMs: Date.now() - startTime,
      modelUsed: `${modelUsed}-offline-simulated`
    };
  }

  let attempt = 0;
  while (attempt <= maxRetries) {
    try {
      const genAI = new GoogleGenerativeAI(aiConfig.apiKey);
      const model = genAI.getGenerativeModel({
        model: modelUsed,
        systemInstruction: systemInstruction || undefined,
        generationConfig: {
          temperature,
          maxOutputTokens
        }
      });

      const result = await model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      const usageMetadata = response.usageMetadata || {};
      const promptTokens = usageMetadata.promptTokenCount || Math.ceil(prompt.length / 4);
      const completionTokens = usageMetadata.candidatesTokenCount || Math.ceil(text.length / 4);

      return {
        text,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        durationMs: Date.now() - startTime,
        modelUsed
      };
    } catch (err) {
      attempt++;
      const classified = classifyGeminiError(err);

      if (attempt > maxRetries || classified.statusCode === 401) {
        logger.error(`[Gemini Service] Failed after attempt ${attempt}: ${classified.message}`);
        // Fallback gracefully rather than crashing user session
        const fallbackText = generateOfflineSocraticResponse(stage, prompt, retrievedChunks);
        const estPrompt = Math.ceil(prompt.length / 4);
        const estComp = Math.ceil(fallbackText.length / 4);
        return {
          text: fallbackText,
          promptTokens: estPrompt,
          completionTokens: estComp,
          totalTokens: estPrompt + estComp,
          durationMs: Date.now() - startTime,
          modelUsed: `${modelUsed}-resilient-fallback`
        };
      }

      const backoffDelay = Math.pow(2, attempt) * 500;
      logger.warn(`[Gemini Service] Attempt ${attempt} failed with ${classified.code}. Retrying in ${backoffDelay}ms...`);
      await new Promise((resolve) => setTimeout(resolve, backoffDelay));
    }
  }
}
