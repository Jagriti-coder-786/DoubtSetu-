import { retrieveRAGContext, buildSocraticSystemInstruction, buildPromptWithContext, ABSTENTION_MESSAGE } from "./ragService.js";
import { generateSocraticCompletion } from "./geminiService.js";
import { validateAndExtractCitations } from "./citationService.js";
import { logger } from "../utils/logger.js";

/**
 * Executes a complete Socratic RAG resolution cycle.
 * 
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.question
 * @param {string} [params.stage="HINT"]
 * @param {string} [params.subjectId]
 * @param {string} [params.topicId]
 * @param {string} [params.documentId]
 * @param {Array<{ sender: string, content: string }>} [params.history=[]]
 * @returns {Promise<{
 *   content: string,
 *   stage: string,
 *   citations: Array<Object>,
 *   isAbstained: boolean,
 *   usage: {
 *     promptTokens: number,
 *     completionTokens: number,
 *     totalTokens: number,
 *     durationMs: number,
 *     modelUsed: string
 *   }
 * }>}
 */
export async function executeSocraticDoubtCycle({
  userId,
  question,
  stage = "HINT",
  subjectId,
  topicId,
  documentId,
  history = []
}) {
  const normalizedStage = ["HINT", "EXPLANATION", "ANSWER"].includes(stage?.toUpperCase())
    ? stage.toUpperCase()
    : "HINT";

  const startTime = Date.now();

  // 1. Retrieve RAG Context
  const ragResult = await retrieveRAGContext({
    userId,
    question,
    subjectId,
    topicId,
    documentId,
    limit: 4
  });

  // 2. Handle Abstention if context is insufficient
  if (ragResult.isAbstained) {
    logger.info(`[Socratic Engine] Abstaining on query for user ${userId}: Insufficient syllabus grounding.`);
    return {
      content: ABSTENTION_MESSAGE,
      stage: normalizedStage,
      citations: [],
      isAbstained: true,
      usage: {
        promptTokens: Math.ceil(question.length / 4),
        completionTokens: Math.ceil(ABSTENTION_MESSAGE.length / 4),
        totalTokens: Math.ceil((question.length + ABSTENTION_MESSAGE.length) / 4),
        durationMs: Date.now() - startTime,
        modelUsed: "abstention-guardrail"
      }
    };
  }

  // 3. Assemble Prompts with Grounded Context & Boundary
  const systemInstruction = buildSocraticSystemInstruction(normalizedStage);
  const compositePrompt = buildPromptWithContext({
    question,
    stage: normalizedStage,
    contextText: ragResult.contextText,
    history
  });

  // 4. Call Gemini Generation Service
  const completion = await generateSocraticCompletion({
    prompt: compositePrompt,
    systemInstruction,
    stage: normalizedStage,
    retrievedChunks: ragResult.retrievedChunks
  });

  // 5. Authoritatively Validate Citations against DB
  const { validatedCitations, cleanContent } = await validateAndExtractCitations(
    completion.text,
    ragResult.retrievedChunks,
    userId
  );

  return {
    content: cleanContent,
    stage: normalizedStage,
    citations: validatedCitations,
    isAbstained: false,
    usage: {
      promptTokens: completion.promptTokens,
      completionTokens: completion.completionTokens,
      totalTokens: completion.totalTokens,
      durationMs: Date.now() - startTime,
      modelUsed: completion.modelUsed
    }
  };
}
