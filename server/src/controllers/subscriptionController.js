import { PLANS } from "../config/plansConfig.js";
import { getEntitlementSummary, getUserActivePlan } from "../services/entitlementService.js";
import { Subscription } from "../models/Subscription.js";
import { logger } from "../utils/logger.js";

/**
 * Returns public list of available SaaS plans and entitlements.
 */
export async function handleGetPlans(req, res, next) {
  try {
    const plansList = Object.values(PLANS);
    return res.status(200).json({
      success: true,
      data: plansList
    });
  } catch (err) {
    logger.error(`[Subscription Controller] Get plans error: ${err.message}`);
    next(err);
  }
}

/**
 * Returns student's active plan, quotas, and remaining days.
 */
export async function handleGetCurrentSubscription(req, res, next) {
  try {
    const summary = await getEntitlementSummary(req.user._id);
    return res.status(200).json({
      success: true,
      data: summary
    });
  } catch (err) {
    logger.error(`[Subscription Controller] Current sub error: ${err.message}`);
    next(err);
  }
}

/**
 * Allows user to set cancel flag on subscription without revoking earned validity days.
 */
export async function handleCancelSubscription(req, res, next) {
  try {
    const { reason } = req.body;
    const sub = await Subscription.findOne({
      userId: req.user._id,
      status: "ACTIVE"
    }).sort({ validUntil: -1 });

    if (!sub) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "No Active Subscription",
        status: 404,
        detail: "No active paid subscription found to cancel."
      });
    }

    sub.status = "CANCELLED";
    sub.cancelReason = reason || "User requested cancellation.";
    await sub.save();

    logger.info(`[Subscription Controller] Subscription ${sub._id} cancelled by user ${req.user._id}.`);

    return res.status(200).json({
      success: true,
      message: "Subscription cancelled. Your Pro access remains active until the end of your prepaid period.",
      data: {
        validUntil: sub.validUntil,
        status: sub.status
      }
    });
  } catch (err) {
    logger.error(`[Subscription Controller] Cancel error: ${err.message}`);
    next(err);
  }
}
