import { TopicMastery } from "../models/TopicMastery.js";
import { QuizAttempt } from "../models/QuizAttempt.js";
import { RevisionSchedule } from "../models/RevisionSchedule.js";
import { logger } from "../utils/logger.js";

/**
 * Calculates overall Bayesian mastery distribution and metrics across all student topics.
 * 
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function getMasteryOverview(userId) {
  const masteries = await TopicMastery.find({ userId })
    .populate({ path: "topicId", select: "title unitName", options: { bypassTenant: true } })
    .populate({ path: "subjectId", select: "name code color", options: { bypassTenant: true } })
    .lean();

  const distribution = {
    CRITICAL: 0,
    WEAK: 0,
    DEVELOPING: 0,
    GOOD: 0,
    MASTERED: 0
  };

  let totalAttemptsSum = 0;
  let totalRecallsSum = 0;
  let totalProbabilitySum = 0;

  for (const m of masteries) {
    if (distribution[m.status] !== undefined) {
      distribution[m.status]++;
    }
    totalAttemptsSum += m.totalAttempts || 0;
    totalRecallsSum += m.successfulRecalls || 0;
    totalProbabilitySum += m.bayesianProbability !== undefined ? m.bayesianProbability : (m.masteryScore / 100);
  }

  const totalTopics = masteries.length;
  const averageProbability = totalTopics > 0 ? totalProbabilitySum / totalTopics : 0.5;
  const averageMasteryScore = Math.round(averageProbability * 1000) / 10;
  const overallAccuracy = totalAttemptsSum > 0 ? Math.round((totalRecallsSum / totalAttemptsSum) * 1000) / 10 : 0;

  return {
    totalTopicsTracked: totalTopics,
    averageMasteryScore,
    overallAccuracy,
    totalAttempts: totalAttemptsSum,
    successfulRecalls: totalRecallsSum,
    distribution,
    topics: masteries
  };
}

/**
 * Identifies weak and critical topics that require urgent active recall intervention.
 * 
 * @param {string} userId
 * @param {number} [limit=10]
 * @returns {Promise<Array<Object>>}
 */
export async function getWeakTopics(userId, limit = 10) {
  const weakTopics = await TopicMastery.find({
    userId,
    status: { $in: ["CRITICAL", "WEAK"] }
  })
    .sort({ masteryScore: 1, totalAttempts: -1 })
    .limit(limit)
    .populate({ path: "topicId", select: "title unitName difficultyLevel", options: { bypassTenant: true } })
    .populate({ path: "subjectId", select: "name code color", options: { bypassTenant: true } })
    .lean();

  return weakTopics;
}

/**
 * Returns topics scheduled for spaced repetition revision that are due today or overdue.
 * 
 * @param {string} userId
 * @param {number} [limit=10]
 * @returns {Promise<Array<Object>>}
 */
export async function getRevisionQueue(userId, limit = 10) {
  const cutoff = new Date(Date.now() + 24 * 60 * 60 * 1000); // due up to 24h into the future

  const queue = await TopicMastery.find({
    userId,
    nextRevisionDate: { $lte: cutoff }
  })
    .sort({ nextRevisionDate: 1 })
    .limit(limit)
    .populate({ path: "topicId", select: "title unitName", options: { bypassTenant: true } })
    .populate({ path: "subjectId", select: "name code color", options: { bypassTenant: true } })
    .lean();

  const now = Date.now();
  return queue.map((item) => {
    const isOverdue = new Date(item.nextRevisionDate).getTime() < now;
    const daysDiff = Math.round((new Date(item.nextRevisionDate).getTime() - now) / (1000 * 60 * 60 * 24));
    return {
      ...item,
      isOverdue,
      daysDiff
    };
  });
}

/**
 * Computes modeled Ebbinghaus forgetting curve projections for the student over a 14-day horizon.
 * R(t) = exp(-t / S)
 * 
 * @param {string} userId
 * @returns {Promise<Array<{ day: number, retentionPercentage: number }>>}
 */
export async function getRetentionForecast(userId) {
  const masteries = await TopicMastery.find({ userId }).lean();

  // Average stability S based on interval and ease factor
  let avgStability = 3.0; // default stability factor
  if (masteries.length > 0) {
    const totalS = masteries.reduce((sum, m) => {
      const ef = m.easinessFactor || 2.5;
      const interval = m.repetitionIntervalDays || 1;
      return sum + (ef * interval);
    }, 0);
    avgStability = Math.max(1.5, totalS / masteries.length);
  }

  const forecast = [];
  for (let day = 0; day <= 14; day++) {
    // Ebbinghaus exponential decay
    const retention = Math.exp(-day / avgStability);
    forecast.push({
      day,
      retentionPercentage: Math.round(retention * 1000) / 10
    });
  }

  return forecast;
}

/**
 * Fetches recent quiz performance history.
 * 
 * @param {string} userId
 * @param {number} [limit=10]
 * @returns {Promise<Array<Object>>}
 */
export async function getRecentQuizHistory(userId, limit = 10) {
  const attempts = await QuizAttempt.find({ userId })
    .sort({ completedAt: -1 })
    .limit(limit)
    .populate({ path: "quizSetId", select: "title difficulty mode", options: { bypassTenant: true } })
    .populate({ path: "topicId", select: "title unitName", options: { bypassTenant: true } })
    .populate({ path: "subjectId", select: "name code color", options: { bypassTenant: true } })
    .lean();

  return attempts;
}
