import {
  createPaymentOrder,
  verifyPaymentSignature,
  activateSubscription,
  processWebhookEvent
} from "../services/razorpayService.js";
import { Payment } from "../models/Payment.js";
import { Invoice } from "../models/Invoice.js";
import { logger } from "../utils/logger.js";

/**
 * Initiates Razorpay checkout order for selected subscription plan.
 */
export async function handleCreateOrder(req, res, next) {
  try {
    const { planId } = req.body;
    if (!planId) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "The 'planId' field is required."
      });
    }

    const orderData = await createPaymentOrder({
      userId: req.user._id,
      planId,
      userEmail: req.user.email,
      userName: req.user.fullName
    });

    return res.status(201).json({
      success: true,
      message: "Payment order created successfully.",
      data: orderData
    });
  } catch (err) {
    logger.error(`[Payment Controller] Create order error: ${err.message}`);
    next(err);
  }
}

/**
 * Verifies Razorpay checkout signature and activates the subscription.
 */
export async function handleVerifyPayment(req, res, next) {
  try {
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature, paymentMethod } = req.body;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "razorpayOrderId, razorpayPaymentId, and razorpaySignature are required."
      });
    }

    // Cryptographic signature check
    const isValid = verifyPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    });

    if (!isValid) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/invalid-signature",
        title: "Payment Verification Failed",
        status: 400,
        detail: "Razorpay cryptographic payment signature does not match."
      });
    }

    // Activate subscription & generate invoice
    const result = await activateSubscription({
      userId: req.user._id,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      paymentMethod
    });

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully. Subscription activated.",
      data: {
        subscription: result.subscription,
        invoice: result.invoice
      }
    });
  } catch (err) {
    logger.error(`[Payment Controller] Verify error: ${err.message}`);
    next(err);
  }
}

/**
 * Secure raw-body HMAC-SHA256 Webhook listener for asynchronous events.
 */
export async function handleWebhook(req, res, next) {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const rawBody = req.rawBody || JSON.stringify(req.body);

    const outcome = await processWebhookEvent({
      rawBody,
      signature,
      payload: req.body
    });

    return res.status(200).json({
      received: true,
      outcome
    });
  } catch (err) {
    logger.error(`[Payment Controller] Webhook error: ${err.message}`);
    return res.status(err.statusCode || 500).json({
      type: "https://doubtsetu.com/errors/webhook-failure",
      title: "Webhook Processing Failure",
      status: err.statusCode || 500,
      detail: err.message
    });
  }
}

/**
 * Returns payment history for authenticated student.
 */
export async function handleGetPaymentHistory(req, res, next) {
  try {
    const payments = await Payment.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: payments
    });
  } catch (err) {
    logger.error(`[Payment Controller] Payment history error: ${err.message}`);
    next(err);
  }
}

/**
 * Returns invoice records for authenticated student.
 */
export async function handleGetInvoices(req, res, next) {
  try {
    const invoices = await Invoice.find({ userId: req.user._id })
      .sort({ issuedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: invoices
    });
  } catch (err) {
    logger.error(`[Payment Controller] Invoices error: ${err.message}`);
    next(err);
  }
}
