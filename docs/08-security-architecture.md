# DOUBTSETU — Security & Privacy Architecture

**Document Reference:** `DOC-SEC-008`  
**Version:** 1.0.0  
**Compliance Standards:** OWASP Top 10 + Privacy Principles + Zero-Trust Multi-Tenancy

---

## 1. Threat Model & Security Posture

DoubtSetu handles proprietary student study notes, personal academic trajectories, and financial transaction records. The security architecture adheres to **Defense in Depth**:

```
[Layer 1: Network & Edge]      Cloudflare CDN + DDoS Shield + WAF + Strict TLS 1.3
              │
              ▼
[Layer 2: HTTP Transport]      Helmet Security Headers + CORS Whitelist + Rate Limiting
              │
              ▼
[Layer 3: Authentication]      Bcrypt (12 Rounds) + Short-lived JWT + HttpOnly Cookie Rotation
              │
              ▼
[Layer 4: Request Validation]  Strict Joi Schema Sanitization + Prompt Injection Regex Filters
              │
              ▼
[Layer 5: Business Access]     Role-Based Access Control (RBAC: STUDENT vs ADMIN)
              │
              ▼
[Layer 6: Data Isolation]      Mongoose Tenant Plugin (Mandatory userId Filter Enforcement)
              │
              ▼
[Layer 7: Storage & Secrets]   AES-256 Volume Encryption + Pre-signed S3 URLs + KMS Secrets
```

---

## 2. Authentication & Credential Security

### Password Hashing
* **Algorithm**: `bcrypt` with `12` salt rounds.
* **Complexity Policy**: Minimum 8 characters, at least 1 uppercase letter, 1 lowercase letter, 1 numeric digit, and 1 special symbol (`!@#$%^&*`).

### Token Lifecycle & Storage Matrix

| Token Type | Lifespan | Delivery / Storage | Purpose |
| :--- | :--- | :--- | :--- |
| **Access Token** | 15 Minutes | In-Memory (React Zustand) / `Authorization: Bearer` Header | Authorizing stateless REST API requests |
| **Refresh Token** | 7 Days | `HttpOnly`, `Secure`, `SameSite=Strict` Cookie | Seamless token rotation; invisible to JavaScript |
| **Password Reset Token**| 15 Minutes | Single-use email link containing cryptographically random hex | Password recovery verification |

### Token Rotation & Family Breach Revocation
Every invocation of `POST /api/auth/refresh`:
1. Validates the incoming refresh token against the SHA-256 hash stored in `refreshTokens`.
2. **Breach Detection**: If the token was already marked as revoked or replaced, an adversary may have intercepted it. The server immediately **revokes all active tokens for that user ID**, forcing all sessions to log out.
3. If valid, the current token is marked as `isRevoked: true, replacedByTokenHash: newHash`, and a newly minted token pair is issued.

---

## 3. Network Transport & HTTP Security Headers

### Helmet Configuration (`src/middleware/securityHeaders.js`)
```javascript
import helmet from "helmet";

export const configureSecurityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"], // Tailwind CSS & KaTeX support
      imgSrc: ["'self'", "data:", "https://doubtsetu-storage.r2.cloudflarestorage.com"],
      connectSrc: ["'self'", "https://api.razorpay.com", "https://generativelanguage.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: []
    }
  },
  crossOriginEmbedderPolicy: false, // Required for embedded PDF viewers
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  frameguard: { action: "deny" },
  noSniff: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
});
```

### Strict CORS Policy
```javascript
import cors from "cors";

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",")
  : ["http://localhost:5173", "https://app.doubtsetu.com"];

export const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (e.g. mobile or server-to-server) or matching origins
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("CORS policy violation: Origin not allowed"));
    }
  },
  credentials: true, // Required for HttpOnly cookie exchange
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"]
};
```

---

## 4. Rate Limiting & Abuse Prevention

DoubtSetu employs Redis-backed sliding window rate limiters using `rate-limiter-flexible`:

| Endpoint Class | Limit Window | Max Requests | Key Target | Failure Action |
| :--- | :--- | :--- | :--- | :--- |
| **Authentication (`/api/auth/*`)** | 15 Minutes | 10 requests | IP Address | HTTP 429 + Exponential backoff |
| **Document Upload Intent** | 1 Hour | 5 uploads (Free) / 25 (Pro) | `userId` | HTTP 429 (Upload quota exceeded) |
| **AI Socratic Stream (`/api/ai/*`)**| 1 Minute | 15 requests | `userId` | HTTP 429 + SSE Error Event |
| **Standard REST (`/api/*`)** | 1 Minute | 120 requests | IP + `userId` | HTTP 429 Standard Error |

---

## 5. Document Security & Pre-signed Direct Storage

To safeguard student privacy and prevent the server from becoming a bottleneck:
1. **No Binary Uploads to API Server**: The Express server never buffers large PDF files in memory or on local disks.
2. **Pre-signed S3/R2 URLs**:
   - The client requests an upload intent via `POST /api/documents/upload-intent`.
   - The server validates file size (< 25MB Free / 50MB Pro) and mime type (`application/pdf`).
   - The server generates an S3 pre-signed `PUT` URL with a 15-minute expiration:
     ```javascript
     const command = new PutObjectCommand({
       Bucket: process.env.STORAGE_BUCKET_NAME,
       Key: `users/${userId}/documents/${docId}.pdf`,
       ContentType: "application/pdf"
     });
     const preSignedUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
     ```
3. **Pre-signed Download URLs**: When a student clicks an inline citation `[Page 14]` to view the source PDF snippet, the server generates a time-bound `GET` pre-signed URL valid for only 5 minutes. No document URL is ever publicly permanently accessible.

---

## 6. Payment Security & Signature Verification

Client-side payment confirmations are never trusted. All upgrades require mathematical signature verification:

```javascript
import crypto from "crypto";

export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  const generatedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(generatedSignature, "utf-8"),
    Buffer.from(signature, "utf-8")
  );
}

export function verifyRazorpayWebhook(rawBody, signatureHeader) {
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature, "utf-8"),
    Buffer.from(signatureHeader, "utf-8")
  );
}
```

---

## 7. Audit Logging & Data Deletion Policy

### Audit Logging
All security-sensitive operations are captured in the immutable `auditLogs` collection:
* Authentication failures exceeding threshold.
* Role changes (e.g. promoting a user to `ADMIN`).
* Manual document deletions or batch resets.
* Payment signature verification failures.
* Data export requests.

### Data Deletion & Privacy Policy
When a student requests account deletion:
1. All active refresh tokens and sessions are immediately revoked.
2. A background BullMQ cleanup job is enqueued:
   - Permanently deletes all uploaded PDF objects from S3/R2 storage.
   - Deletes all related records across `documentChunks` (removing vectors from Atlas Vector Search).
   - Cascades deletion to `conversations`, `messages`, `quizAttempts`, `topicMastery`, and `studyPlans`.
   - Anonymizes transaction history in `payments` (retaining transaction amounts and dates for statutory tax and accounting requirements without personal identity markers).
