import {
  getPlatformMetrics,
  listUsersAdmin,
  updateUserSuspension,
  updateUserRole,
  listAuditLogs
} from "../services/adminService.js";
import { Subscription } from "../models/Subscription.js";
import { Payment } from "../models/Payment.js";
import { logger } from "../utils/logger.js";

/**
 * Returns platform financial and operational metrics.
 */
export async function handleGetMetrics(req, res, next) {
  try {
    const metrics = await getPlatformMetrics();
    return res.status(200).json({
      success: true,
      data: metrics
    });
  } catch (err) {
    logger.error(`[Admin Controller] Metrics error: ${err.message}`);
    next(err);
  }
}

/**
 * Returns filtered and paginated list of user accounts.
 */
export async function handleListUsers(req, res, next) {
  try {
    const { page, limit, search, role, planTier, isSuspended } = req.query;
    const result = await listUsersAdmin({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      search,
      role,
      planTier,
      isSuspended
    });

    return res.status(200).json({
      success: true,
      data: result
    });
  } catch (err) {
    logger.error(`[Admin Controller] List users error: ${err.message}`);
    next(err);
  }
}

/**
 * Suspends or reactivates a user account.
 */
export async function handleUpdateUserSuspension(req, res, next) {
  try {
    const { id } = req.params;
    const { isSuspended, reason } = req.body;

    if (isSuspended === undefined) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "The 'isSuspended' boolean field is required."
      });
    }

    const updatedUser = await updateUserSuspension({
      userId: id,
      adminUser: req.user,
      isSuspended: Boolean(isSuspended),
      reason
    });

    return res.status(200).json({
      success: true,
      message: `User account ${isSuspended ? "suspended" : "reactivated"} successfully.`,
      data: updatedUser
    });
  } catch (err) {
    logger.error(`[Admin Controller] Suspend user error: ${err.message}`);
    next(err);
  }
}

/**
 * Changes a user's role.
 */
export async function handleUpdateUserRole(req, res, next) {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!role || !["STUDENT", "ADMIN"].includes(role)) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "Role must be 'STUDENT' or 'ADMIN'."
      });
    }

    const updatedUser = await updateUserRole({
      userId: id,
      adminUser: req.user,
      newRole: role
    });

    return res.status(200).json({
      success: true,
      message: `User role updated to ${role}.`,
      data: updatedUser
    });
  } catch (err) {
    logger.error(`[Admin Controller] Update role error: ${err.message}`);
    next(err);
  }
}

/**
 * Lists all platform subscriptions.
 */
export async function handleListSubscriptions(req, res, next) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 50;
    const subscriptions = await Subscription.find()
      .setOptions({ bypassTenant: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate({ path: "userId", select: "fullName email planTier role" })
      .lean();

    return res.status(200).json({
      success: true,
      data: subscriptions
    });
  } catch (err) {
    logger.error(`[Admin Controller] Subscriptions list error: ${err.message}`);
    next(err);
  }
}

/**
 * Lists platform audit logs.
 */
export async function handleListAuditLogs(req, res, next) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 50;
    const logs = await listAuditLogs(limit);

    return res.status(200).json({
      success: true,
      data: logs
    });
  } catch (err) {
    logger.error(`[Admin Controller] Audit logs error: ${err.message}`);
    next(err);
  }
}
