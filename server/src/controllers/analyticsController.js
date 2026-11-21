import {
  getMasteryOverview,
  getWeakTopics,
  getRevisionQueue,
  getRetentionForecast,
  getRecentQuizHistory
} from "../services/analyticsService.js";
import { logger } from "../utils/logger.js";

/**
 * Returns overall Bayesian mastery distribution and metrics for student.
 */
export async function handleGetMastery(req, res, next) {
  try {
    const overview = await getMasteryOverview(req.user._id);
    return res.status(200).json({
      success: true,
      data: overview
    });
  } catch (err) {
    logger.error(`[Analytics Controller] Mastery error: ${err.message}`);
    next(err);
  }
}

/**
 * Returns weak topics requiring urgent focus.
 */
export async function handleGetWeakTopics(req, res, next) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 10;
    const weak = await getWeakTopics(req.user._id, limit);
    return res.status(200).json({
      success: true,
      data: weak
    });
  } catch (err) {
    logger.error(`[Analytics Controller] Weak topics error: ${err.message}`);
    next(err);
  }
}

/**
 * Returns active recall revision queue due for SM-2 review.
 */
export async function handleGetRevisionQueue(req, res, next) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 10;
    const queue = await getRevisionQueue(req.user._id, limit);
    return res.status(200).json({
      success: true,
      data: queue
    });
  } catch (err) {
    logger.error(`[Analytics Controller] Revision queue error: ${err.message}`);
    next(err);
  }
}

/**
 * Returns modeled 14-day Ebbinghaus memory retention decay curve.
 */
export async function handleGetRetentionForecast(req, res, next) {
  try {
    const forecast = await getRetentionForecast(req.user._id);
    return res.status(200).json({
      success: true,
      data: forecast
    });
  } catch (err) {
    logger.error(`[Analytics Controller] Retention forecast error: ${err.message}`);
    next(err);
  }
}

/**
 * Returns student's recent quiz attempt history and accuracy trends.
 */
export async function handleGetRecentHistory(req, res, next) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 10;
    const history = await getRecentQuizHistory(req.user._id, limit);
    return res.status(200).json({
      success: true,
      data: history
    });
  } catch (err) {
    logger.error(`[Analytics Controller] History error: ${err.message}`);
    next(err);
  }
}

/**
 * High-level dashboard summary card metrics.
 */
export async function handleGetSummary(req, res, next) {
  try {
    const userId = req.user._id;
    const [overview, weak, queue, recent] = await Promise.all([
      getMasteryOverview(userId),
      getWeakTopics(userId, 5),
      getRevisionQueue(userId, 5),
      getRecentQuizHistory(userId, 5)
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalTopics: overview.totalTopicsTracked,
        averageMastery: overview.averageMasteryScore,
        overallAccuracy: overview.overallAccuracy,
        totalAttempts: overview.totalAttempts,
        distribution: overview.distribution,
        weakTopicsCount: weak.length,
        dueRevisionsCount: queue.length,
        weakTopics: weak,
        revisionQueue: queue,
        recentAttempts: recent
      }
    });
  } catch (err) {
    logger.error(`[Analytics Controller] Summary error: ${err.message}`);
    next(err);
  }
}
