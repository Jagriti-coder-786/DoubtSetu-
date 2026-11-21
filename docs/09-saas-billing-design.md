# DOUBTSETU — SaaS Subscription & Billing Architecture

**Document Reference:** `DOC-BIL-009`  
**Version:** 1.0.0  
**Payment Gateway:** Razorpay (India & Global INR/USD)  
**Model:** Prepaid Fixed-Validity Access Passes (30-day Monthly & 365-day Annual)

---

## 1. SaaS Pricing Strategy & Entitlement Matrix

DoubtSetu avoids friction-heavy recurring e-Mandates, which suffer from high failure rates under Indian Reserve Bank (RBI) regulations. Instead, it utilizes **Prepaid Access Passes** with automated renewal reminders.

| Feature Dimension | Free Tier ("Explorer") | Pro Monthly Pass (₹499) | Pro Annual Pass (₹4,499) |
| :--- | :--- | :--- | :--- |
| **Pass Duration** | Lifetime | 30 Days | 365 Days (25% Savings) |
| **Uploaded Documents** | Max 2 Documents | Max 25 Documents | Max 25 Documents |
| **Max File Size / Pages**| 15 MB / 50 pages | 50 MB / 300 pages | 50 MB / 300 pages |
| **Syllabus Hierarchies** | 1 Active Syllabus | Unlimited Syllabi | Unlimited Syllabi |
| **Daily AI Questions** | 15 Socratic interactions / day | 300 interactions / day | 300 interactions / day |
| **Socratic Depth Modes**| Hint & Basic Explanation | Hint, Deep Explanation, Exam-Grade Rubric | Hint, Deep Explanation, Exam-Grade Rubric |
| **Active Recall Quizzes**| 2 Quiz Sets / week (MCQs only) | Unlimited Quizzes (MCQ, Short-Answer, Flashcards) | Unlimited Quizzes (All Formats) |
| **Memory Heatmap** | Weekly snapshot (Manual refresh) | Real-time continuous decay alerts | Real-time continuous decay alerts |
| **Study Planner** | Basic checklist | Algorithmic exam countdown + Streak Freeze | Algorithmic exam countdown + Streak Freeze |
| **OCR Capabilities** | Digital text extraction only | Advanced Cloud Vision / Gemini OCR | Advanced Cloud Vision / Gemini OCR |
| **Support Channel** | Community Discord | Priority in-app support | Priority in-app support |

---

## 2. Subscription Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> FREE_TIER: User Registration

    FREE_TIER --> PAYMENT_PENDING: User Initiates Checkout (POST /api/payments/create-order)
    
    state PAYMENT_PENDING {
        [*] --> OrderCreatedInRazorpay
        OrderCreatedInRazorpay --> AwaitingClientPayment
    }

    PAYMENT_PENDING --> FREE_TIER: Payment Modal Dismissed / Abandoned
    PAYMENT_PENDING --> PAYMENT_FAILED: Payment Rejected by Bank
    PAYMENT_PENDING --> PRO_ACTIVE: Signature Verified (Client Callback OR Webhook)

    state PRO_ACTIVE {
        [*] --> EntitlementsUnlocked
        EntitlementsUnlocked --> UsageMonitored
        UsageMonitored --> ExpiryWarning: T - 5 Days to Expiration
    }

    PAYMENT_FAILED --> PAYMENT_PENDING: Retry Checkout
    
    PRO_ACTIVE --> PRO_ACTIVE: User Purchases Extension Pass
    PRO_ACTIVE --> GRACE_PERIOD: ValidUntil Reached (3-day Grace Period)
    
    state GRACE_PERIOD {
        [*] --> ReadOnlyMode
        ReadOnlyMode --> QuotasLockedToFree
    }

    GRACE_PERIOD --> PRO_ACTIVE: Renewal Pass Purchased
    GRACE_PERIOD --> EXPIRED: Grace Period Ends Without Renewal
    EXPIRED --> FREE_TIER: Plan Tier Downgraded to FREE
```

---

## 3. Two-Tier Verification Handshake (Zero-Trust)

A common vulnerability in web applications is trusting the frontend response after payment checkout. DoubtSetu treats client-side payment success solely as a trigger for verification, never as proof of entitlement.

```
       [Client Razorpay Modal]
                  │
                  ▼ Returns paymentId, orderId, signature
       [React Frontend]
                  │
                  ▼ POST /api/payments/verify
       [Express API Gateway]
                  │
                  ▼ Computes HMAC-SHA256 with RAZORPAY_KEY_SECRET
             { Match? }
            /          \
      YES  /            \  NO
          ▼              ▼
   [Activate Pro Pass]  [Throw 400 & Log Security Audit]
```

### Server-Side Signature Verification (`src/services/billingService.js`)
```javascript
import crypto from "crypto";
import { Payment } from "../models/Payment.js";
import { Subscription } from "../models/Subscription.js";
import { User } from "../models/User.js";

export async function verifyAndActivatePayment({ userId, orderId, paymentId, signature, planId }) {
  // 1. Recompute cryptographic signature
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const isAuthentic = crypto.timingSafeEqual(
    Buffer.from(expectedSignature, "utf-8"),
    Buffer.from(signature, "utf-8")
  );

  if (!isAuthentic) {
    throw new Error("Tampered or invalid payment signature.");
  }

  // 2. Fetch payment record
  const payment = await Payment.findOne({ razorpayOrderId: orderId, userId });
  if (!payment) throw new Error("Payment order not found.");

  // 3. Mark payment captured
  payment.status = "CAPTURED";
  payment.razorpayPaymentId = paymentId;
  payment.razorpaySignature = signature;
  await payment.save();

  // 4. Calculate validity duration
  const durationDays = planId === "PRO_ANNUAL" ? 365 : 30;
  const currentSub = await Subscription.findOne({ userId, status: "ACTIVE" });
  
  let validUntil = new Date();
  if (currentSub && currentSub.validUntil > new Date()) {
    // Extend existing active pass
    validUntil = new Date(currentSub.validUntil.getTime() + durationDays * 24 * 60 * 60 * 1000);
  } else {
    // Fresh pass
    validUntil = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
  }

  // 5. Update Subscription and User Plan Tier
  await Subscription.findOneAndUpdate(
    { userId },
    {
      planId,
      status: "ACTIVE",
      validUntil,
      latestPaymentId: payment._id,
      updatedAt: new Date()
    },
    { upsert: true, new: true }
  );

  await User.findByIdAndUpdate(userId, { planTier: "PRO" });

  return { verified: true, planTier: "PRO", validUntil };
}
```

---

## 4. Webhook Ingestion & Idempotency Engine

In cases where the student’s browser tab closes, mobile battery dies, or network drops immediately after bank deduction, Razorpay webhooks serve as the authoritative **Asynchronous Source of Truth**.

### Webhook Handling Specification
* **Endpoint**: `POST /api/payments/webhook`
* **Security**: Verified using `X-Razorpay-Signature` against `RAZORPAY_WEBHOOK_SECRET`.
* **Events Monitored**:
  - `payment.captured`: Confirms funds successfully received.
  - `payment.failed`: Records failed attempts and logs bank error codes.
* **Idempotency Strategy**: The system queries the `payments` collection by `razorpayOrderId`. If the record already reflects `status: "CAPTURED"`, the webhook acknowledges with HTTP `200 OK` without duplicating subscription extension days.

---

## 5. Expiration & Grace Period Management

* **T - 5 Days**: Automated in-app banner and email notification: *"Your DoubtSetu Pro Pass expires in 5 days. Extend now to protect your active streaks and custom notes."*
* **T - 0 Days**: Subscription transitions to `GRACE_PERIOD` for 72 hours. Quotas are frozen at Free tier, but uploaded documents and custom syllabi are preserved in read-only mode without deletion.
* **T + 3 Days**: User's `planTier` reverts to `FREE`. Excess documents beyond the Free quota (2 documents) are marked `isArchived: true` (hidden from vector search, but recoverable upon Pro reactivation).
