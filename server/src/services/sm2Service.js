import { TopicMastery } from "../models/TopicMastery.js";
import { RevisionSchedule } from "../models/RevisionSchedule.js";
import { logger } from "../utils/logger.js";

/**
 * Calculates next SM-2 interval, repetition count, and updated easiness factor.
 * 
 * Formula:
 * EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
 * EF' = max(1.3, EF')
 * 
 * If q < 3: n' = 0, I' = 1
 * If q >= 3:
 *   n == 0 -> I' = 1, n' = 1
 *   n == 1 -> I' = 6, n' = 2
 *   n >= 2 -> I' = round(I * EF'), n' = n + 1
 * 
 * @param {Object} params
 * @param {number} params.quality - Recall quality grade (0 to 5)
 * @param {number} [params.repetitionCount=0] - Current repetition count (n)
 * @param {number} [params.easinessFactor=2.5] - Current easiness factor (EF)
 * @param {number} [params.intervalDays=1] - Previous interval in days (I)
 * @returns {{
 *   nextIntervalDays: number,
 *   nextRepetitionCount: number,
 *   nextEasinessFactor: number,
 *   nextRevisionDate: Date
 * }}
 */
export function calculateSM2({
  quality,
  repetitionCount = 0,
  easinessFactor = 2.5,
  intervalDays = 1
}) {
  const q = Math.max(0, Math.min(5, Math.round(Number(quality) || 0)));
  let ef = Math.max(1.3, Number(easinessFactor) || 2.5);
  let n = Math.max(0, Number(repetitionCount) || 0);
  let i = Math.max(1, Number(intervalDays) || 1);

  // Update Easiness Factor (EF)
  // EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
  const delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  ef = Math.max(1.3, ef + delta);
  ef = Math.round(ef * 1000) / 1000; // Keep 3 decimals

  let nextIntervalDays;
  let nextRepetitionCount;

  if (q < 3) {
    // Failed recall: reset repetitions, review tomorrow
    nextRepetitionCount = 0;
    nextIntervalDays = 1;
  } else {
    // Successful recall
    if (n === 0) {
      nextIntervalDays = 1;
      nextRepetitionCount = 1;
    } else if (n === 1) {
      nextIntervalDays = 6;
      nextRepetitionCount = 2;
    } else {
      nextIntervalDays = Math.max(1, Math.round(i * ef));
      nextRepetitionCount = n + 1;
    }
  }

  // Calculate next revision timestamp
  const now = new Date();
  const nextRevisionDate = new Date(now.getTime() + nextIntervalDays * 24 * 60 * 60 * 1000);

  return {
    nextIntervalDays,
    nextRepetitionCount,
    nextEasinessFactor: ef,
    nextRevisionDate
  };
}

/**
 * Maps percentage accuracy (0 - 100) to an SM-2 recall quality rating (0 - 5).
 * 
 * @param {number} accuracyPercentage
 * @returns {number}
 */
export function mapAccuracyToQuality(accuracyPercentage) {
  const acc = Math.max(0, Math.min(100, Number(accuracyPercentage) || 0));
  if (acc >= 90) return 5;
  if (acc >= 80) return 4;
  if (acc >= 60) return 3;
  if (acc >= 40) return 2;
  if (acc >= 20) return 1;
  return 0;
}

/**
 * Records an active recall review and updates spaced repetition schedule on TopicMastery.
 * 
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.userId
 * @param {string|mongoose.Types.ObjectId} params.subjectId
 * @param {string|mongoose.Types.ObjectId} params.topicId
 * @param {number} params.quality - SM-2 quality 0-5
 * @returns {Promise<Object>} Updated TopicMastery document
 */
export async function scheduleSM2Review({ userId, subjectId, topicId, quality }) {
  if (!userId || !topicId) {
    throw new Error("userId and topicId are required for scheduling SM-2 review.");
  }

  let mastery = await TopicMastery.findOne({ userId, topicId });

  if (!mastery) {
    mastery = new TopicMastery({
      userId,
      subjectId,
      topicId,
      repetitionCount: 0,
      easinessFactor: 2.5,
      repetitionIntervalDays: 1
    });
  }

  const sm2Result = calculateSM2({
    quality,
    repetitionCount: mastery.repetitionCount || 0,
    easinessFactor: mastery.easinessFactor || 2.5,
    intervalDays: mastery.repetitionIntervalDays || 1
  });

  mastery.easinessFactor = sm2Result.nextEasinessFactor;
  mastery.repetitionIntervalDays = sm2Result.nextIntervalDays;
  mastery.repetitionCount = sm2Result.nextRepetitionCount;
  mastery.lastRecallQuality = quality;
  mastery.lastRevisedAt = new Date();
  mastery.nextRevisionDate = sm2Result.nextRevisionDate;

  // Append to review history (keep last 20 entries)
  if (!Array.isArray(mastery.reviewHistory)) {
    mastery.reviewHistory = [];
  }
  mastery.reviewHistory.push({
    reviewedAt: new Date(),
    quality,
    easinessFactor: sm2Result.nextEasinessFactor,
    intervalDays: sm2Result.nextIntervalDays,
    repetitionCount: sm2Result.nextRepetitionCount
  });

  if (mastery.reviewHistory.length > 20) {
    mastery.reviewHistory = mastery.reviewHistory.slice(-20);
  }

  await mastery.save();

  // Upsert RevisionSchedule record
  try {
    await RevisionSchedule.findOneAndUpdate(
      { userId, topicId, status: "PENDING" },
      {
        userId,
        subjectId: mastery.subjectId || subjectId,
        topicId,
        scheduledFor: sm2Result.nextRevisionDate,
        status: "PENDING",
        priorityRank: quality < 3 ? 1 : 2
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    logger.warn(`[SM-2 Service] Failed to upsert RevisionSchedule: ${err.message}`);
  }

  logger.info(
    `[SM-2 Service] Scheduled revision for topic ${topicId}: interval=${sm2Result.nextIntervalDays}d, EF=${sm2Result.nextEasinessFactor}, nextDate=${sm2Result.nextRevisionDate.toISOString()}`
  );

  return mastery;
}
