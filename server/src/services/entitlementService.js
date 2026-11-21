import { Subscription } from "../models/Subscription.js";
import { User } from "../models/User.js";
import { Document } from "../models/Document.js";
import { UsageLog } from "../models/UsageLog.js";
import { QuizSet } from "../models/QuizSet.js";
import { PLANS, getPlanConfig } from "../config/plansConfig.js";
import { logger } from "../utils/logger.js";

/**
 * Resolves active subscription for user.
 * If paid pass has expired, handles non-destructive downgrade without deleting any documents.
 * 
 * @param {string} userId
 * @returns {Promise<{ plan: Object, subscription: Object|null, isGracePeriod: boolean }>}
 */
export async function getUserActivePlan(userId) {
  const now = new Date();

  // Find latest active or recently expired subscription
  const sub = await Subscription.findOne({
    userId,
    status: { $in: ["ACTIVE", "PAST_DUE"] }
  }).sort({ validUntil: -1 });

  if (!sub) {
    return {
      plan: PLANS.FREE_TIER,
      subscription: null,
      isGracePeriod: false
    };
  }

  // Check if currently valid
  if (sub.validUntil > now) {
    const plan = getPlanConfig(sub.planId);
    return {
      plan,
      subscription: sub,
      isGracePeriod: false
    };
  }

  // Check 3-day grace period
  const gracePeriodCutoff = new Date(sub.validUntil.getTime() + 3 * 24 * 60 * 60 * 1000);
  if (now <= gracePeriodCutoff) {
    if (sub.status !== "PAST_DUE") {
      sub.status = "PAST_DUE";
      await sub.save();
    }
    const plan = getPlanConfig(sub.planId);
    return {
      plan,
      subscription: sub,
      isGracePeriod: true
    };
  }

  // Fully expired: update status to EXPIRED and ensure User planTier is FREE
  if (sub.status !== "EXPIRED") {
    sub.status = "EXPIRED";
    await sub.save();

    await User.updateOne({ _id: userId }, { planTier: "FREE" });
    logger.info(`[Entitlement Service] Subscription ${sub._id} expired for user ${userId}. Safely downgraded to FREE tier.`);
  }

  return {
    plan: PLANS.FREE_TIER,
    subscription: sub,
    isGracePeriod: false
  };
}

/**
 * Checks if user is permitted to upload a document of given size and page count.
 * 
 * @param {string} userId
 * @param {number} [fileSizeBytes=0]
 * @param {number} [pageCount=1]
 * @returns {Promise<{ allowed: boolean, reason?: string, currentCount: number, maxAllowed: number }>}
 */
export async function checkUploadEntitlement(userId, fileSizeBytes = 0, pageCount = 1) {
  const { plan } = await getUserActivePlan(userId);
  const maxDocs = plan.features.maxDocuments;
  const maxMb = plan.features.maxFileSizeMb;
  const maxPages = plan.features.maxPagesPerDoc;

  // Count active documents currently owned
  const currentCount = await Document.countDocuments({ userId, isArchived: { $ne: true } });

  if (currentCount >= maxDocs) {
    return {
      allowed: false,
      reason: `Document upload limit reached (${currentCount}/${maxDocs} documents on ${plan.name}). Please upgrade to Scholar Pro for up to 25 documents.`,
      currentCount,
      maxAllowed: maxDocs
    };
  }

  const fileSizeMb = fileSizeBytes / (1024 * 1024);
  if (fileSizeMb > maxMb) {
    return {
      allowed: false,
      reason: `File size (${fileSizeMb.toFixed(1)} MB) exceeds your plan maximum of ${maxMb} MB.`,
      currentCount,
      maxAllowed: maxDocs
    };
  }

  if (pageCount > maxPages) {
    return {
      allowed: false,
      reason: `Document page count (${pageCount} pages) exceeds your plan limit of ${maxPages} pages.`,
      currentCount,
      maxAllowed: maxDocs
    };
  }

  return {
    allowed: true,
    currentCount,
    maxAllowed: maxDocs
  };
}

/**
 * Checks if user has remaining daily AI query quota.
 * 
 * @param {string} userId
 * @returns {Promise<{ allowed: boolean, remaining: number, limit: number }>}
 */
export async function checkAiQueryEntitlement(userId) {
  const { plan } = await getUserActivePlan(userId);
  const dailyLimit = plan.features.dailyAiQueries;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const usedToday = await UsageLog.countDocuments({
    userId,
    action: "ASK_QUESTION",
    createdAt: { $gte: startOfDay }
  });

  const remaining = Math.max(0, dailyLimit - usedToday);
  const allowed = usedToday < dailyLimit;

  return {
    allowed,
    remaining,
    limit: dailyLimit,
    usedToday
  };
}

/**
 * Checks if user is permitted to generate another active recall quiz.
 * 
 * @param {string} userId
 * @returns {Promise<{ allowed: boolean, remaining: number, limit: number }>}
 */
export async function checkQuizGenerationEntitlement(userId) {
  const { plan } = await getUserActivePlan(userId);
  const maxPerWeek = plan.features.maxQuizzesPerWeek;

  if (maxPerWeek >= 99999) {
    return { allowed: true, remaining: 99999, limit: 99999 };
  }

  const now = new Date();
  const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
  startOfWeek.setHours(0, 0, 0, 0);

  const generatedThisWeek = await QuizSet.countDocuments({
    userId,
    createdAt: { $gte: startOfWeek }
  });

  const remaining = Math.max(0, maxPerWeek - generatedThisWeek);
  const allowed = generatedThisWeek < maxPerWeek;

  return {
    allowed,
    remaining,
    limit: maxPerWeek,
    usedThisWeek: generatedThisWeek
  };
}

/**
 * Aggregates live quota and entitlement telemetry for student billing dashboard.
 * 
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function getEntitlementSummary(userId) {
  const { plan, subscription, isGracePeriod } = await getUserActivePlan(userId);

  const [aiUsage, docCount, quizCount] = await Promise.all([
    checkAiQueryEntitlement(userId),
    Document.countDocuments({ userId, isArchived: { $ne: true } }),
    QuizSet.countDocuments({ userId })
  ]);

  const daysRemaining = subscription && subscription.validUntil
    ? Math.max(0, Math.ceil((new Date(subscription.validUntil).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  return {
    planId: plan.id,
    planName: plan.name,
    billingCycle: plan.billingCycle,
    status: subscription ? subscription.status : "ACTIVE",
    isGracePeriod,
    validUntil: subscription ? subscription.validUntil : null,
    daysRemaining,
    quotas: {
      documents: {
        used: docCount,
        max: plan.features.maxDocuments,
        percentage: Math.min(100, Math.round((docCount / plan.features.maxDocuments) * 100))
      },
      aiQueries: {
        usedToday: aiUsage.usedToday,
        maxDaily: aiUsage.limit,
        remaining: aiUsage.remaining,
        percentage: Math.min(100, Math.round((aiUsage.usedToday / aiUsage.limit) * 100))
      },
      quizzes: {
        totalGenerated: quizCount,
        maxPerWeek: plan.features.maxQuizzesPerWeek
      }
    },
    features: plan.features
  };
}
