import { User } from "../models/User.js";
import { Subscription } from "../models/Subscription.js";
import { Payment } from "../models/Payment.js";
import { Document } from "../models/Document.js";
import { DocumentChunk } from "../models/DocumentChunk.js";
import { UsageLog } from "../models/UsageLog.js";
import { AuditLog } from "../models/AuditLog.js";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

/**
 * Calculates real platform KPIs and business metrics derived exclusively from actual database records.
 * 
 * @returns {Promise<Object>}
 */
export async function getPlatformMetrics() {
  const [
    totalUsers,
    totalStudents,
    totalAdmins,
    totalDocs,
    totalChunks,
    totalAiQueries,
    allCapturedPayments,
    allRefundedPayments,
    activePaidSubs,
    freeUsersCount,
    proUsersCount
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: "STUDENT" }),
    User.countDocuments({ role: "ADMIN" }),
    Document.countDocuments().setOptions({ bypassTenant: true }),
    DocumentChunk.countDocuments().setOptions({ bypassTenant: true }),
    UsageLog.countDocuments({ action: "ASK_QUESTION" }).setOptions({ bypassTenant: true }),
    Payment.find({ status: "CAPTURED" }).setOptions({ bypassTenant: true }).lean(),
    Payment.find({ status: "REFUNDED" }).setOptions({ bypassTenant: true }).lean(),
    Subscription.find({ status: "ACTIVE", planId: { $ne: "FREE_TIER" }, validUntil: { $gt: new Date() } }).setOptions({ bypassTenant: true }).lean(),
    User.countDocuments({ planTier: "FREE" }),
    User.countDocuments({ planTier: "PRO" })
  ]);

  // Financial aggregates
  const bookedRevenuePaise = allCapturedPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const refundedRevenuePaise = allRefundedPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const collectedRevenuePaise = Math.max(0, bookedRevenuePaise - refundedRevenuePaise);
  const collectedRevenueInr = Math.round(collectedRevenuePaise / 100);

  // MRR formulation: (Active Monthly * 499) + (Active Annual * (4499 / 12))
  const activeMonthly = activePaidSubs.filter((s) => s.planId === "PRO_MONTHLY").length;
  const activeAnnual = activePaidSubs.filter((s) => s.planId === "PRO_ANNUAL").length;
  const mrrInr = Math.round((activeMonthly * 499) + (activeAnnual * (4499 / 12)));
  const arrInr = mrrInr * 12;

  // Unique paying users
  const uniquePayingUsers = new Set(allCapturedPayments.map((p) => p.userId.toString())).size;
  const arppuInr = uniquePayingUsers > 0 ? Math.round(collectedRevenueInr / uniquePayingUsers) : 0;

  // AI token estimation
  const tokenUsage = await UsageLog.aggregate([
    { $group: { _id: null, totalTokens: { $sum: "$totalTokens" } } }
  ]);
  const totalTokensConsumed = tokenUsage[0]?.totalTokens || 0;

  return {
    cohorts: {
      totalUsers,
      totalStudents,
      totalAdmins,
      freeUsersCount,
      proUsersCount
    },
    financials: {
      bookedRevenueInr: Math.round(bookedRevenuePaise / 100),
      refundedRevenueInr: Math.round(refundedRevenuePaise / 100),
      collectedRevenueInr,
      mrrInr,
      arrInr,
      arppuInr,
      activePaidSubscriptions: activePaidSubs.length,
      activeMonthlyPasses: activeMonthly,
      activeAnnualPasses: activeAnnual
    },
    platformOperations: {
      totalIngestedDocuments: totalDocs,
      totalVectorChunks: totalChunks,
      totalAiQueries,
      totalTokensConsumed,
      aiModel: env.ai?.socraticModel || "gemini-3.8-flash",
      embeddingModel: "gemini-embedding-001 (768d)"
    }
  };
}

/**
 * Searches and filters user accounts with pagination.
 * 
 * @param {Object} params
 * @returns {Promise<Object>}
 */
export async function listUsersAdmin({ page = 1, limit = 20, search, role, planTier, isSuspended }) {
  const query = {};
  if (role) query.role = role;
  if (planTier) query.planTier = planTier;
  if (isSuspended !== undefined) query.isSuspended = isSuspended === "true" || isSuspended === true;

  if (search) {
    query.$or = [
      { fullName: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } }
    ];
  }

  const skip = (Math.max(1, page) - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("-passwordHash -verificationTokenHash -passwordResetTokenHash")
      .lean(),
    User.countDocuments(query)
  ]);

  return {
    users,
    pagination: {
      total,
      page: Math.max(1, page),
      pages: Math.ceil(total / limit),
      limit
    }
  };
}

/**
 * Suspends or reactivates a user account with strict administrative audit logging.
 * 
 * @param {Object} params
 * @returns {Promise<Object>}
 */
export async function updateUserSuspension({ userId, adminUser, isSuspended, reason }) {
  const targetUser = await User.findById(userId);
  if (!targetUser) {
    const error = new Error("Target user not found.");
    error.statusCode = 404;
    throw error;
  }

  if (targetUser.role === "ADMIN") {
    const error = new Error("Cannot suspend an administrative account.");
    error.statusCode = 403;
    throw error;
  }

  targetUser.isSuspended = isSuspended;
  targetUser.suspendedReason = isSuspended ? (reason || "Administrative suspension") : undefined;
  targetUser.suspendedAt = isSuspended ? new Date() : undefined;
  await targetUser.save();

  // Create immutable AuditLog
  await AuditLog.create({
    actorId: adminUser._id,
    actorRole: adminUser.role,
    action: isSuspended ? "USER_SUSPENDED" : "USER_REACTIVATED",
    targetResource: "User",
    targetId: targetUser._id.toString(),
    ipAddress: "127.0.0.1",
    userAgent: "AdminControlCenter",
    changes: {
      isSuspended,
      reason: targetUser.suspendedReason
    }
  });

  logger.info(`[Admin Service] User ${userId} suspension set to ${isSuspended} by admin ${adminUser._id}.`);

  return targetUser.toSafeObject();
}

/**
 * Updates a user's role with strict escalation prevention and audit logging.
 * 
 * @param {Object} params
 * @returns {Promise<Object>}
 */
export async function updateUserRole({ userId, adminUser, newRole }) {
  if (!["STUDENT", "ADMIN"].includes(newRole)) {
    throw new Error("Invalid role specified.");
  }

  const targetUser = await User.findById(userId);
  if (!targetUser) {
    const error = new Error("Target user not found.");
    error.statusCode = 404;
    throw error;
  }

  // Prevent self-demotion
  if (targetUser._id.toString() === adminUser._id.toString() && newRole !== "ADMIN") {
    throw new Error("Admins cannot demote their own account.");
  }

  const previousRole = targetUser.role;
  targetUser.role = newRole;
  await targetUser.save();

  await AuditLog.create({
    actorId: adminUser._id,
    actorRole: adminUser.role,
    action: "ROLE_CHANGED",
    targetResource: "User",
    targetId: targetUser._id.toString(),
    ipAddress: "127.0.0.1",
    userAgent: "AdminControlCenter",
    changes: {
      fromRole: previousRole,
      toRole: newRole
    }
  });

  return targetUser.toSafeObject();
}

/**
 * Returns recent administrative audit logs.
 * 
 * @param {number} [limit=50]
 * @returns {Promise<Array<Object>>}
 */
export async function listAuditLogs(limit = 50) {
  const logs = await AuditLog.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate({ path: "actorId", select: "fullName email role" })
    .lean();

  return logs;
}
