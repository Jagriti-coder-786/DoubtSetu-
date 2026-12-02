import crypto from "crypto";
import Razorpay from "razorpay";
import { env } from "../config/env.js";
import { PLANS, getPlanConfig } from "../config/plansConfig.js";
import { Payment } from "../models/Payment.js";
import { Subscription } from "../models/Subscription.js";
import { Invoice } from "../models/Invoice.js";
import { WebhookEvent } from "../models/WebhookEvent.js";
import { User } from "../models/User.js";
import { logger } from "../utils/logger.js";

// Initialize Razorpay client if credentials are configured
let razorpayInstance = null;
if (!env.isTest && env.razorpay?.keyId && env.razorpay?.keySecret) {
  try {
    razorpayInstance = new Razorpay({
      key_id: env.razorpay.keyId,
      key_secret: env.razorpay.keySecret
    });
  } catch (err) {
    logger.warn(`[Razorpay Service] Could not initialize client: ${err.message}`);
  }
}

/**
 * Creates a Razorpay payment order for a selected subscription plan.
 * 
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.planId
 * @param {string} [params.userEmail]
 * @param {string} [params.userName]
 * @returns {Promise<Object>} Order details for client checkout
 */
export async function createPaymentOrder({ userId, planId, userEmail, userName }) {
  const plan = getPlanConfig(planId);
  if (plan.id === "FREE_TIER" || plan.pricePaise <= 0) {
    throw new Error("Cannot create a payment order for the Free tier.");
  }

  const receipt = `rcpt_${userId.toString().slice(-6)}_${Date.now().toString().slice(-6)}`;
  let razorpayOrderId;

  if (razorpayInstance) {
    try {
      const order = await razorpayInstance.orders.create({
        amount: plan.pricePaise,
        currency: "INR",
        receipt,
        notes: {
          userId: userId.toString(),
          planId: plan.id,
          planName: plan.name
        }
      });
      razorpayOrderId = order.id;
    } catch (err) {
      logger.error(`[Razorpay Service] Order creation error: ${err.message}`);
      throw new Error(`Razorpay gateway error: ${err.message}`);
    }
  } else {
    // Simulated test-mode order for local development and CI testing
    logger.debug("[Razorpay Service] Running in test simulation mode.");
    razorpayOrderId = `order_sim_${crypto.randomBytes(8).toString("hex")}`;
  }

  // Record payment intent in database
  const payment = await Payment.create({
    userId,
    razorpayOrderId,
    amount: plan.pricePaise,
    currency: "INR",
    planId: plan.id,
    status: "CREATED",
    metadata: {
      userEmail,
      userName,
      planName: plan.name,
      durationDays: plan.durationDays
    }
  });

  return {
    orderId: razorpayOrderId,
    amount: plan.pricePaise,
    amountInr: plan.priceInr,
    currency: "INR",
    keyId: env.razorpay?.keyId || "rzp_test_simulation",
    planId: plan.id,
    planName: plan.name,
    receipt,
    paymentId: payment._id
  };
}

/**
 * Validates HMAC-SHA256 signature returned by Razorpay client checkout modal.
 * 
 * @param {Object} params
 * @param {string} params.razorpayOrderId
 * @param {string} params.razorpayPaymentId
 * @param {string} params.razorpaySignature
 * @returns {boolean}
 */
export function verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }

  const secret = (env.isTest ? null : env.razorpay?.keySecret) || "mock_secret_for_tests";
  const body = `${razorpayOrderId}|${razorpayPaymentId}`;

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature, "utf-8"),
    Buffer.from(razorpaySignature, "utf-8")
  );
}

/**
 * Activates or extends a student's Pro subscription upon verified payment.
 * 
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.razorpayOrderId
 * @param {string} params.razorpayPaymentId
 * @param {string} params.razorpaySignature
 * @param {string} [params.paymentMethod="CARD"]
 * @returns {Promise<Object>}
 */
export async function activateSubscription({
  userId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  paymentMethod = "CARD"
}) {
  const payment = await Payment.findOne({ razorpayOrderId }).setOptions({ bypassTenant: true });
  if (!payment) {
    throw new Error(`No payment record found matching order ${razorpayOrderId}`);
  }

  // Update payment status
  payment.razorpayPaymentId = razorpayPaymentId;
  payment.razorpaySignature = razorpaySignature;
  payment.status = "CAPTURED";
  payment.paymentMethod = paymentMethod;
  await payment.save();

  const plan = getPlanConfig(payment.planId);
  const now = new Date();
  const durationMs = plan.durationDays * 24 * 60 * 60 * 1000;

  // Additive validity: if already active, add duration onto existing validUntil
  let subscription = await Subscription.findOne({
    userId,
    status: { $in: ["ACTIVE", "PAST_DUE"] }
  }).sort({ validUntil: -1 });

  let newValidUntil;
  if (subscription && subscription.validUntil > now) {
    newValidUntil = new Date(subscription.validUntil.getTime() + durationMs);
  } else {
    newValidUntil = new Date(now.getTime() + durationMs);
  }

  if (subscription) {
    subscription.planId = plan.id;
    subscription.status = "ACTIVE";
    subscription.validUntil = newValidUntil;
    subscription.billingCycle = plan.billingCycle;
    subscription.latestPaymentId = payment._id;
    await subscription.save();
  } else {
    subscription = await Subscription.create({
      userId,
      planId: plan.id,
      status: "ACTIVE",
      startedAt: now,
      validUntil: newValidUntil,
      billingCycle: plan.billingCycle,
      latestPaymentId: payment._id
    });
  }

  // Upgrade User account tier to PRO
  await User.updateOne({ _id: userId }, { planTier: "PRO" });

  // Generate official customer Invoice
  const user = await User.findById(userId).lean();
  const invoiceNumber = `INV-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;

  const invoice = await Invoice.create({
    userId,
    paymentId: payment._id,
    subscriptionId: subscription._id,
    invoiceNumber,
    planId: plan.id,
    planName: plan.name,
    amount: payment.amount,
    currency: payment.currency,
    taxAmount: Math.round(payment.amount * 0.18), // 18% GST estimate
    billingDetails: {
      fullName: user?.fullName || "Scholar",
      email: user?.email || ""
    },
    issuedAt: now
  });

  logger.info(
    `[Razorpay Service] Activated ${plan.name} for user ${userId}. Valid until ${newValidUntil.toISOString()} (Invoice: ${invoiceNumber})`
  );

  return {
    subscription,
    payment,
    invoice
  };
}

/**
 * Validates HMAC-SHA256 signature on raw webhook payloads.
 * 
 * @param {Buffer|string} rawBody
 * @param {string} signature
 * @returns {boolean}
 */
export function verifyWebhookSignature(rawBody, signature) {
  if (!rawBody || !signature) return false;

  const secret = env.razorpay?.webhookSecret || "mock_webhook_secret_for_tests";
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, "utf-8"),
      Buffer.from(signature, "utf-8")
    );
  } catch {
    return false;
  }
}

/**
 * Processes an incoming Razorpay webhook event with strict idempotency.
 * 
 * @param {Object} params
 * @param {Buffer|string} params.rawBody
 * @param {string} params.signature
 * @param {Object} params.payload
 * @returns {Promise<Object>}
 */
export async function processWebhookEvent({ rawBody, signature, payload }) {
  // 1. Verify Webhook Signature
  const isValid = verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    const error = new Error("Invalid Razorpay webhook signature.");
    error.statusCode = 400;
    throw error;
  }

  const eventId = payload.event_id || payload.id || `evt_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const eventType = payload.event;

  // 2. Idempotency Check: Reject duplicates
  const existing = await WebhookEvent.findOne({ eventId });
  if (existing) {
    logger.info(`[Razorpay Webhook] Duplicate event ${eventId} ignored (already ${existing.status}).`);
    return { status: "ALREADY_PROCESSED", eventId };
  }

  // 3. Record pending webhook event
  const webhookRecord = await WebhookEvent.create({
    eventId,
    event: eventType,
    status: "PENDING",
    payload
  });

  try {
    const entity = payload.payload?.payment?.entity || payload.payload?.order?.entity;
    const orderId = entity?.order_id || entity?.id;
    const paymentId = entity?.id;

    if (eventType === "payment.captured" || eventType === "order.paid") {
      const payment = await Payment.findOne({ razorpayOrderId: orderId }).setOptions({ bypassTenant: true });
      if (payment && payment.status !== "CAPTURED") {
        await activateSubscription({
          userId: payment.userId,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId || payment.razorpayPaymentId || `pay_${Date.now()}`,
          razorpaySignature: signature,
          paymentMethod: entity?.method || "CARD"
        });
      }
    } else if (eventType === "payment.failed") {
      const payment = await Payment.findOne({ razorpayOrderId: orderId }).setOptions({ bypassTenant: true });
      if (payment) {
        payment.status = "FAILED";
        payment.failureReason = entity?.error_description || "Payment authorization failed.";
        await payment.save();
        logger.warn(`[Razorpay Webhook] Payment failed for order ${orderId}: ${payment.failureReason}`);
      }
    } else if (eventType === "refund.created" || eventType === "refund.processed") {
      const payment = await Payment.findOne({ razorpayOrderId: orderId }).setOptions({ bypassTenant: true });
      if (payment) {
        payment.status = "REFUNDED";
        await payment.save();
        logger.info(`[Razorpay Webhook] Payment refunded for order ${orderId}.`);
      }
    }

    webhookRecord.status = "PROCESSED";
    webhookRecord.processedAt = new Date();
    await webhookRecord.save();

    return { status: "PROCESSED", eventId, event: eventType };
  } catch (err) {
    webhookRecord.status = "FAILED";
    webhookRecord.errorMessage = err.message;
    await webhookRecord.save();
    logger.error(`[Razorpay Webhook] Error processing event ${eventId}: ${err.message}`);
    throw err;
  }
}
