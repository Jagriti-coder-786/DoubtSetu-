import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  handleCreateOrder,
  handleVerifyPayment,
  handleWebhook,
  handleGetPaymentHistory,
  handleGetInvoices
} from "../controllers/paymentController.js";

const router = express.Router();

// Webhook endpoint is publicly reachable by Razorpay servers (verified via cryptographic HMAC)
router.post("/webhook", handleWebhook);

// Protected student payment endpoints
router.use(authenticate);

router.post("/create-order", handleCreateOrder);
router.post("/verify", handleVerifyPayment);
router.get("/history", handleGetPaymentHistory);
router.get("/invoices", handleGetInvoices);

export default router;
