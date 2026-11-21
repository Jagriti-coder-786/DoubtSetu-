import { TopicMastery } from "../models/TopicMastery.js";
import { logger } from "../utils/logger.js";

/**
 * Pure mathematical calculation of Bayesian Laplace-smoothed mastery probability.
 * 
 * Beta-Binomial conjugate update:
 * P(correct) = (C + alpha) / (N + alpha + beta)
 * 
 * @param {number} correctCount - Number of correct attempts (C)
 * @param {number} totalCount - Total number of valid attempts (N)
 * @param {number} [alpha=1] - Prior success parameter
 * @param {number} [beta=1] - Prior failure parameter
 * @returns {{
 *   probability: number,
 *   percentage: number,
 *   accuracy: number,
 *   status: string,
 *   confidence: number,
 *   variance: number
 * }}
 */
export function computeBayesianMastery(correctCount, totalCount, alpha = 1, beta = 1) {
  const C = Math.max(0, Number(correctCount) || 0);
  const N = Math.max(C, Number(totalCount) || 0);
  const a = Math.max(0.1, Number(alpha) || 1);
  const b = Math.max(0.1, Number(beta) || 1);

  // Bayesian posterior mean
  const probability = (C + a) / (N + a + b);
  const percentage = Math.round(probability * 1000) / 10; // e.g. 75.4%

  // Empirical accuracy
  const accuracy = N > 0 ? Math.round((C / N) * 1000) / 10 : 0;

  // Posterior variance: Var[P] = (a' * b') / ((a' + b')^2 * (a' + b' + 1))
  const aPrime = C + a;
  const bPrime = (N - C) + b;
  const sumPrime = aPrime + bPrime;
  const variance = (aPrime * bPrime) / (Math.pow(sumPrime, 2) * (sumPrime + 1));

  // Sample size confidence metric: asymptotically approaches 1.0 as N grows
  const confidence = Math.min(1.0, Math.round((N / (N + 5)) * 100) / 100);

  // Status tiers
  let status = "CRITICAL";
  if (probability >= 0.90) {
    status = "MASTERED";
  } else if (probability >= 0.75) {
    status = "GOOD";
  } else if (probability >= 0.60) {
    status = "DEVELOPING";
  } else if (probability >= 0.40) {
    status = "WEAK";
  } else {
    status = "CRITICAL";
  }

  return {
    probability: Number(probability.toFixed(4)),
    percentage,
    accuracy,
    status,
    confidence,
    variance: Number(variance.toFixed(6))
  };
}

/**
 * Updates or creates a student's TopicMastery record based on new quiz responses.
 * 
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.subjectId
 * @param {string|mongoose.Types.ObjectId} params.topicId
 * @param {number} params.correctInAttempt - Number of correct answers in current attempt
 * @param {number} params.totalInAttempt - Total questions in current attempt
 * @param {number} [params.alpha=1]
 * @param {number} [params.beta=1]
 * @returns {Promise<Object>} Updated TopicMastery document
 */
export async function updateTopicMastery({
  userId,
  subjectId,
  topicId,
  correctInAttempt,
  totalInAttempt,
  alpha = 1,
  beta = 1
}) {
  if (!userId || !topicId) {
    throw new Error("userId and topicId are required for updating topic mastery.");
  }

  let mastery = await TopicMastery.findOne({ userId, topicId });

  if (!mastery) {
    mastery = new TopicMastery({
      userId,
      subjectId,
      topicId,
      alpha,
      beta,
      totalAttempts: 0,
      successfulRecalls: 0,
      incorrectAttempts: 0
    });
  }

  // Increment cumulative counters
  const validTotalDelta = Math.max(0, Number(totalInAttempt) || 0);
  const validCorrectDelta = Math.min(validTotalDelta, Math.max(0, Number(correctInAttempt) || 0));
  const validIncorrectDelta = validTotalDelta - validCorrectDelta;

  mastery.totalAttempts += validTotalDelta;
  mastery.successfulRecalls += validCorrectDelta;
  mastery.incorrectAttempts += validIncorrectDelta;

  // Recompute Bayesian estimation
  const stats = computeBayesianMastery(
    mastery.successfulRecalls,
    mastery.totalAttempts,
    mastery.alpha || alpha,
    mastery.beta || beta
  );

  mastery.bayesianProbability = stats.probability;
  mastery.masteryScore = stats.percentage;
  mastery.status = stats.status;
  mastery.lastRevisedAt = new Date();

  await mastery.save();

  logger.info(
    `[Mastery Service] Updated topic ${topicId} for user ${userId}: Score=${mastery.masteryScore}% Status=${mastery.status} (N=${mastery.totalAttempts}, C=${mastery.successfulRecalls})`
  );

  return mastery;
}
