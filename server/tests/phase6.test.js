import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import crypto from "crypto";
import mongoose from "mongoose";
import app from "../src/app.js";
import { User } from "../src/models/User.js";
import { Subscription } from "../src/models/Subscription.js";
import { Payment } from "../src/models/Payment.js";
import { Invoice } from "../src/models/Invoice.js";
import { WebhookEvent } from "../src/models/WebhookEvent.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { Document } from "../src/models/Document.js";
import { UsageLog } from "../src/models/UsageLog.js";
import { TokenService } from "../src/services/tokenService.js";
import { PLANS } from "../src/config/plansConfig.js";
import {
  createPaymentOrder,
  verifyPaymentSignature,
  activateSubscription,
  verifyWebhookSignature,
  processWebhookEvent
} from "../src/services/razorpayService.js";
import {
  getUserActivePlan,
  checkUploadEntitlement,
  checkAiQueryEntitlement
} from "../src/services/entitlementService.js";
import { getPlatformMetrics } from "../src/services/adminService.js";

describe("Phase 6: Razorpay Billing, Subscription SaaS, Admin Operations & Production Launch Suite", () => {
  let studentUser;
  let adminUser;
  let studentToken;
  let adminToken;

  beforeEach(async () => {
    studentUser = await User.create({
      fullName: "Kavya Menon",
      email: "kavya.menon@doubtsetu.test",
      passwordHash: "secure_hash_kavya",
      role: "STUDENT",
      planTier: "FREE"
    });

    adminUser = await User.create({
      fullName: "Vikram Malhotra",
      email: "vikram.admin@doubtsetu.test",
      passwordHash: "secure_hash_vikram",
      role: "ADMIN",
      planTier: "PRO"
    });

    studentToken = TokenService.generateAccessToken(studentUser);
    adminToken = TokenService.generateAccessToken(adminUser);
  });

  // ===========================================================================
  // MODULE 1 & 2: RAZORPAY ORDER CREATION & SIGNATURE VERIFICATION
  // ===========================================================================

  describe("Module 2: Razorpay Order Creation & Signature Verification", () => {
    it("Scenario 1: should create a valid payment order with exact amount in paise", async () => {
      const order = await createPaymentOrder({
        userId: studentUser._id,
        planId: "PRO_MONTHLY",
        userEmail: studentUser.email,
        userName: studentUser.fullName
      });

      expect(order.orderId).toBeDefined();
      expect(order.amount).toBe(49900); // ₹499 in paise
      expect(order.currency).toBe("INR");
      expect(order.planId).toBe("PRO_MONTHLY");

      const paymentInDb = await Payment.findOne({
        userId: studentUser._id,
        razorpayOrderId: order.orderId
      });
      expect(paymentInDb).toBeDefined();
      expect(paymentInDb.status).toBe("CREATED");
    });

    it("Scenario 2: should reject payment order creation for Free tier", async () => {
      await expect(
        createPaymentOrder({
          userId: studentUser._id,
          planId: "FREE_TIER"
        })
      ).rejects.toThrow("Cannot create a payment order for the Free tier");
    });

    it("Scenario 3: should verify genuine HMAC-SHA256 signature and reject forged signature", () => {
      const orderId = "order_test_12345";
      const paymentId = "pay_test_67890";
      const secret = "mock_secret_for_tests";

      const validSignature = crypto
        .createHmac("sha256", secret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

      const isValid = verifyPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSignature
      });
      expect(isValid).toBe(true);

      const forgedSignature = "0000000000000000000000000000000000000000000000000000000000000000";
      const isForgedValid = verifyPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: forgedSignature
      });
      expect(isForgedValid).toBe(false);
    });

    it("Scenario 4: should activate subscription and generate official invoice on valid payment", async () => {
      const order = await createPaymentOrder({
        userId: studentUser._id,
        planId: "PRO_MONTHLY",
        userEmail: studentUser.email,
        userName: studentUser.fullName
      });

      const paymentId = "pay_live_test_001";
      const secret = "mock_secret_for_tests";
      const signature = crypto
        .createHmac("sha256", secret)
        .update(`${order.orderId}|${paymentId}`)
        .digest("hex");

      const activation = await activateSubscription({
        userId: studentUser._id,
        razorpayOrderId: order.orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: signature
      });

      expect(activation.subscription.status).toBe("ACTIVE");
      expect(activation.subscription.planId).toBe("PRO_MONTHLY");
      expect(activation.payment.status).toBe("CAPTURED");
      expect(activation.invoice.invoiceNumber).toMatch(/^INV-/);
      expect(activation.invoice.amount).toBe(49900);

      // Verify User planTier was upgraded to PRO
      const updatedUser = await User.findById(studentUser._id);
      expect(updatedUser.planTier).toBe("PRO");
    });
  });

  // ===========================================================================
  // MODULE 3: PAYMENT WEBHOOK SECURITY & IDEMPOTENCY
  // ===========================================================================

  describe("Module 3: Secure Webhook Processing & Idempotency Guard", () => {
    it("Scenario 5: should verify HMAC signature and process payment.captured webhook", async () => {
      const order = await createPaymentOrder({
        userId: studentUser._id,
        planId: "PRO_MONTHLY",
        userEmail: studentUser.email,
        userName: studentUser.fullName
      });

      const webhookSecret = "mock_webhook_secret_for_tests";
      const payload = {
        event_id: "evt_test_1001",
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: "pay_webhook_999",
              order_id: order.orderId,
              amount: 49900,
              method: "UPI"
            }
          }
        }
      };

      const rawBody = JSON.stringify(payload);
      const signature = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");

      const res = await processWebhookEvent({
        rawBody,
        signature,
        payload
      });

      expect(res.status).toBe("PROCESSED");

      // Verify payment was captured
      const paymentInDb = await Payment.findOne({
        userId: studentUser._id,
        razorpayOrderId: order.orderId
      });
      expect(paymentInDb.status).toBe("CAPTURED");
    });

    it("Scenario 6: should enforce strict idempotency and reject duplicate webhook deliveries", async () => {
      const webhookSecret = "mock_webhook_secret_for_tests";
      const payload = {
        event_id: "evt_test_duplicate_check",
        event: "payment.failed",
        payload: {
          payment: {
            entity: {
              id: "pay_fail_001",
              order_id: "order_mock_non_existent",
              error_description: "Card expired"
            }
          }
        }
      };

      const rawBody = JSON.stringify(payload);
      const signature = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");

      // First delivery: processes normally
      const firstDelivery = await processWebhookEvent({ rawBody, signature, payload });
      expect(firstDelivery.status).toBe("PROCESSED");

      // Second delivery with identical event_id: caught by idempotency guard
      const secondDelivery = await processWebhookEvent({ rawBody, signature, payload });
      expect(secondDelivery.status).toBe("ALREADY_PROCESSED");
    });
  });

  // ===========================================================================
  // MODULE 5: CENTRALIZED ENTITLEMENT & QUOTA ENGINE
  // ===========================================================================

  describe("Module 5: Centralized Entitlement & Quota Enforcement", () => {
    it("Scenario 7: should restrict Free tier to 2 documents maximum", async () => {
      // Create 2 documents for studentUser
      await Document.create({
        userId: studentUser._id,
        title: "Doc 1",
        originalFileName: "doc1.pdf",
        fileSize: 1024,
        fileSha256: "sha_doc1",
        storageKey: "/tmp/doc1.pdf",
        processingStatus: "COMPLETED",
        totalPages: 5,
        totalChunks: 1
      });
      await Document.create({
        userId: studentUser._id,
        title: "Doc 2",
        originalFileName: "doc2.pdf",
        fileSize: 1024,
        fileSha256: "sha_doc2",
        storageKey: "/tmp/doc2.pdf",
        processingStatus: "COMPLETED",
        totalPages: 5,
        totalChunks: 1
      });

      // Third upload attempt should be blocked
      const check = await checkUploadEntitlement(studentUser._id, 1024, 5);
      expect(check.allowed).toBe(false);
      expect(check.reason).toContain("limit reached");
    });

    it("Scenario 8: should enforce daily AI query quota on Free tier (15 queries/day)", async () => {
      // Seed 15 queries for today
      const usagePromises = [];
      for (let i = 0; i < 15; i++) {
        usagePromises.push(
          UsageLog.create({
            userId: studentUser._id,
            action: "ASK_QUESTION",
            modelUsed: "gemini-2.5-flash",
            totalTokens: 100
          })
        );
      }
      await Promise.all(usagePromises);

      const check = await checkAiQueryEntitlement(studentUser._id);
      expect(check.allowed).toBe(false);
      expect(check.remaining).toBe(0);
    });

    it("Scenario 9: should non-destructively downgrade user when paid pass expires without deleting documents", async () => {
      // Seed an expired subscription (expired 5 days ago)
      const pastDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      await Subscription.create({
        userId: studentUser._id,
        planId: "PRO_MONTHLY",
        status: "ACTIVE",
        startedAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
        validUntil: pastDate
      });

      // User had a doc uploaded during Pro
      await Document.create({
        userId: studentUser._id,
        title: "Pro Legacy Doc",
        originalFileName: "pro_doc.pdf",
        fileSize: 1024,
        fileSha256: "sha_pro_doc",
        storageKey: "/tmp/pro_doc.pdf",
        processingStatus: "COMPLETED",
        totalPages: 10,
        totalChunks: 2
      });

      const { plan, isGracePeriod } = await getUserActivePlan(studentUser._id);

      // Successfully resolved to Free tier
      expect(plan.id).toBe("FREE_TIER");
      expect(isGracePeriod).toBe(false);

      // Verify documents are intact
      const remainingDocs = await Document.countDocuments({ userId: studentUser._id });
      expect(remainingDocs).toBe(1);
    });
  });

  // ===========================================================================
  // MODULE 7 & 10: STRICT ADMIN RBAC & PRIVILEGE ESCALATION DEFENSE
  // ===========================================================================

  describe("Module 7 & 10: Admin Control Center & Strict RBAC Hardening", () => {
    it("Scenario 10: should forbid regular student from accessing administrative endpoints (403)", async () => {
      const res = await request(app)
        .get("/api/admin/metrics")
        .set("Authorization", `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
    });

    it("Scenario 11: should allow authenticated Admin to access administrative metrics (200)", async () => {
      const res = await request(app)
        .get("/api/admin/metrics")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.cohorts).toBeDefined();
      expect(res.body.data.financials).toBeDefined();
    });

    it("Scenario 12: should allow Admin to suspend a student account and log audit trail", async () => {
      const res = await request(app)
        .patch(`/api/admin/users/${studentUser._id}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ isSuspended: true, reason: "Terms violation test" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isSuspended).toBe(true);

      // Check audit log
      const auditLog = await AuditLog.findOne({ targetId: studentUser._id.toString() });
      expect(auditLog).toBeDefined();
      expect(auditLog.action).toBe("USER_SUSPENDED");
      expect(auditLog.actorId.toString()).toBe(adminUser._id.toString());
    });

    it("Scenario 13: should forbid Admin from suspending another Admin account", async () => {
      const otherAdmin = await User.create({
        fullName: "Super Admin",
        email: "super.admin@doubtsetu.test",
        passwordHash: "hash_super",
        role: "ADMIN"
      });

      const res = await request(app)
        .patch(`/api/admin/users/${otherAdmin._id}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ isSuspended: true });

      expect(res.status).toBe(403);
    });
  });

  // ===========================================================================
  // MODULE 8: BUSINESS ANALYTICS ON REAL RECORDS
  // ===========================================================================

  describe("Module 8: Business Analytics Derived Exclusively from Database", () => {
    it("Scenario 14: should compute exact financial KPIs (MRR, Booked, Collected) from real payments", async () => {
      // Create captured payment for studentUser
      await Payment.create({
        userId: studentUser._id,
        razorpayOrderId: "order_analytics_001",
        razorpayPaymentId: "pay_analytics_001",
        amount: 49900, // ₹499
        currency: "INR",
        planId: "PRO_MONTHLY",
        status: "CAPTURED"
      });

      // Active subscription for studentUser
      await Subscription.create({
        userId: studentUser._id,
        planId: "PRO_MONTHLY",
        status: "ACTIVE",
        startedAt: new Date(),
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      });

      const metrics = await getPlatformMetrics();

      expect(metrics.financials.collectedRevenueInr).toBe(499);
      expect(metrics.financials.bookedRevenueInr).toBe(499);
      expect(metrics.financials.mrrInr).toBe(499);
      expect(metrics.financials.activePaidSubscriptions).toBe(1);
    });
  });

  // ===========================================================================
  // MODULE 11: HEALTH CHECK & PRODUCTION READINESS
  // ===========================================================================

  describe("Module 11: Production Health Endpoint", () => {
    it("Scenario 15: GET /api/health should report connected database, memory, and uptime", async () => {
      const res = await request(app).get("/api/health");

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe("HEALTHY");
      expect(res.body.data.database).toBe("CONNECTED");
      expect(res.body.data.memory.heapUsedMb).toBeGreaterThan(0);
      expect(res.body.data.uptime).toBeGreaterThanOrEqual(0);
    });
  });
});
