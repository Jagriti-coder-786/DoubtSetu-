import { UsageLog } from "../models/UsageLog.js";
import { User } from "../models/User.js";
import { logger } from "../utils/logger.js";

const DAILY_LIMITS = {
  FREE: 20,
  PRO: 500
};

// Verified official per-million token pricing reference (Gemini 2.5 Flash: ~$0.075 / 1M prompt, ~$0.30 / 1M completion)
const ESTIMATED_COST_PER_PROMPT_TOKEN = 0.075 / 1000000;
const ESTIMATED_COST_PER_COMPLETION_TOKEN = 0.30 / 1000000;

/**
 * Checks whether the user has exceeded their daily AI query quota.
 * 
 * @param {string} userId
 * @param {string} [planTier="FREE"]
 * @returns {Promise<{ allowed: boolean, remaining: number, limit: number }>}
 */
export async function checkDailyAiQuota(userId, planTier = "FREE") {
  const limit = DAILY_LIMITS[planTier?.toUpperCase()] || DAILY_LIMITS.FREE;

  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const count = await UsageLog.countDocuments({
    userId,
    action: "ASK_QUESTION",
    timestamp: { $gte: twentyFourHoursAgo }
  });

  const remaining = Math.max(0, limit - count);
  return {
    allowed: count < limit,
    remaining,
    limit,
    currentUsage: count
  };
}

/**
 * Logs AI token usage and estimated cost to the database.
 * 
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} [params.action="ASK_QUESTION"]
 * @param {string} params.modelUsed
 * @param {number} [params.promptTokens=0]
 * @param {number} [params.completionTokens=0]
 * @param {number} [params.durationMs=0]
 * @returns {Promise<Object>}
 */
export async function recordAiUsage({
  userId,
  action = "ASK_QUESTION",
  modelUsed,
  promptTokens = 0,
  completionTokens = 0,
  durationMs = 0
}) {
  const totalTokens = promptTokens + completionTokens;
  const estimatedCostUSD =
    promptTokens * ESTIMATED_COST_PER_PROMPT_TOKEN +
    completionTokens * ESTIMATED_COST_PER_COMPLETION_TOKEN;

  try {
    const log = await UsageLog.create({
      userId,
      action,
      modelUsed: modelUsed || "gemini-2.5-flash",
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUSD: Number(estimatedCostUSD.toFixed(6)),
      latencyMs: durationMs,
      timestamp: new Date()
    });

    return log;
  } catch (err) {
    logger.warn(`[Usage Tracker] Failed to log AI usage for user ${userId}: ${err.message}`);
    return null;
  }
}
