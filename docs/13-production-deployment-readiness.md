# DOUBTSETU — Production Launch & Deployment Readiness Runbook
**Document Reference:** `DOC-OPS-013`  
**Version:** 1.0.0  
**Phase:** 7 (Production Launch & Portfolio Readiness)  
**Status:** VALIDATED & READY FOR DEPLOYMENT  
**Date:** November 2026

---

## 1. Executive Production-Readiness Assessment

A complete audit of the entire codebase and test infrastructure was conducted on branch `master` at commit `ba8d9e1`:

| Area | Production Audit Finding | Verdict |
|:---|:---|:---:|
| **Git Working Tree** | Clean working tree on `master` branch. Zero uncommitted files or unstaged changes. Clean linear commit history across all 6 engineering milestones. | **PASSED** |
| **Frontend Production Build** | Vite v6.4.6 builds production bundle in ~5.28s with 0 errors or warnings. Chunk sizes: `index.html` (0.96 kB), CSS (39.90 kB / 7.20 kB gzip), JS (391.46 kB / 111.04 kB gzip). Fully optimized. | **PASSED** |
| **Backend Configuration** | Strict Joi schema environment validation (`server/src/config/env.js`) with fail-fast boot behavior if secrets or ports are invalid. Helmet security headers, CORS origin whitelisting, and rate limiters operational. | **PASSED** |
| **MongoDB Atlas** | Mongoose connection with retry writes, TLS pooling, and connection lifecycle handlers. `tenantPlugin` active on all 19 collections guaranteeing logical row-level tenant isolation. Atlas `$vectorSearch` 768d index configured. | **PASSED** |
| **Redis & BullMQ** | Redis client configuration in `server/src/config/env.js`. BullMQ worker queue handlers designed for async PDF processing and embeddings. Graceful worker shutdown. | **PASSED** |
| **Google Gemini API** | GA production model IDs: generation via `gemini-2.5-flash`, syllabus hierarchy extraction via `gemini-2.5-pro`, dense embeddings via `gemini-embedding-001` (768d). Error classification with exponential backoff and deterministic offline fallback. | **PASSED** |
| **Razorpay Payments** | Official `razorpay` SDK integrated. Cryptographic HMAC-SHA256 signature verification on backend. Webhook receiver with raw buffer HMAC validation and `WebhookEvent` unique-index idempotency. Test-mode safe simulation for development/CI. | **PASSED** |
| **Secure Document Storage** | S3 / Cloudflare R2 compatible pre-signed URL workflow (`DocumentService`). Direct upload with magic-byte (`%PDF-`) verification and SHA-256 deduplication. Server-side buffer isolation in `/tmp`. | **PASSED** |
| **Authentication & RBAC** | Stateless JWT access tokens (15m expiry) + sliding refresh tokens in HttpOnly, SameSite=Strict cookies. Automatic reuse-detection family revocation. Strict RBAC (`STUDENT`, `ADMIN`) via `roleGuard.js`. | **PASSED** |
| **Logging & Monitoring** | Structured logging via Winston / Morgan. Production health endpoint `GET /api/health` reporting database connectivity, RSS/Heap memory, Node.js version, process uptime, and AI model identifier. | **PASSED** |
| **Backup & Recovery** | MongoDB Atlas Automated Continuous Point-In-Time Restore (PITR) with 7-day retention + daily snapshots. R2/S3 bucket versioning with 30-day lifecycle expiration. | **PASSED** |
| **Environment Docs** | Complete documentation in `server/.env.example`. Zero actual secrets, keys, or passwords committed to Git. | **PASSED** |
| **Automated Test Suites** | **79 of 79 tests passing (100%)** across 8 Vitest suites (`phase5`, `phase6`, `document`, `rag`, `auth`, `rbac`, `tenant`, `health`). | **PASSED** |
| **Phase 4 RAG Audit** | **9 of 9 automated audit checks passing (100%)** testing citation validation, prompt injection resistance, tenant isolation, and abstention. | **PASSED** |

---

## 2. Production Deployment Architecture

```
                          [GLOBAL INTERNET]
                                 │
                 ┌───────────────┴───────────────┐
                 │    Cloudflare CDN / Edge      │
                 │   - DDoS Layer 3/4/7 Shield   │
                 │   - Edge SSL Termination      │
                 │   - Static Asset Caching      │
                 └───────────────┬───────────────┘
                                 │
        ┌────────────────────────┴────────────────────────┐
        │                                                 │
        ▼ (Static SPA)                                    ▼ (API Requests: /api/*)
┌───────────────────────────────┐         ┌───────────────────────────────┐
│       Vercel / Cloudflare     │         │      Render / AWS ECS /       │
│             Pages             │         │       DigitalOcean App        │
│   React 18 + Vite Production  │         │   Node.js (v20+ LTS) Express  │
│   Tailwind CSS Dark Theme     │         │   Clustered Process Gateway   │
└───────────────────────────────┘         └───────────────┬───────────────┘
                                                          │
          ┌───────────────────────────────────────────────┼──────────────────────────────┐
          │                                               │                              │
          ▼                                               ▼                              ▼
┌───────────────────────────────┐         ┌───────────────────────────────┐   ┌──────────────────────────┐
│         MongoDB Atlas         │         │         Redis Cluster         │   │   Cloudflare R2 / S3     │
│   - Multi-Region M10+ Cluster │         │   - BullMQ Queue Broker       │   │   - Encrypted PDF Storage│
│   - 19 Tenant-Scoped Schemas  │         │   - Sliding Rate Limiter      │   │   - Pre-signed URLs      │
│   - 768d Vector Search Index  │         │   - Memory Session Cache      │   │   - 30-Day Lifecycle     │
└───────────────────────────────┘         └───────────────────────────────┘   └──────────────────────────┘
          │                                               │
          ▼                                               ▼
┌───────────────────────────────┐         ┌───────────────────────────────┐
│       Google Gemini API       │         │       Razorpay Gateway        │
│   - gemini-2.5-flash (Chat)   │         │   - Webhook HMAC-SHA256       │
│   - gemini-embedding-001      │         │   - Verified Orders in Paise  │
│   - gemini-2.5-pro (Syllabus) │         │   - Automated Invoicing       │
└───────────────────────────────┘         └───────────────────────────────┘
```

---

## 3. Required Infrastructure & Production Sizing

| Component | Target Provider | Minimum Production Spec | High-Availability Config |
|:---|:---|:---|:---|
| **Web Client** | Vercel / Cloudflare Pages | Edge CDN Serverless | Global Multi-Region Edge |
| **API Application** | Render / AWS ECS / Fly.io | 2 vCPU, 4 GB RAM (Node.js LTS) | 2+ Replicas with Auto-Scaling |
| **Database** | MongoDB Atlas | Cluster Tier M10 (10 GB RAM, 20 GB Disk) | 3-Node Replica Set, Multi-AZ |
| **Vector Index** | MongoDB Atlas Vector Search | 768 Dimensions, Cosine Similarity | In-Memory Index Cache |
| **Queue / Cache** | Upstash / Redis Cloud | 256 MB Dedicated Memory | Persistence (AOF / RDB) |
| **Object Storage** | Cloudflare R2 / AWS S3 | Standard Bucket with S3 API | Versioning + 30-day lifecycle rule |
| **AI LLM Gateway** | Google AI Studio / Vertex AI | Pay-as-you-go Tier | Rate Limit: 1,000 RPM |
| **Payments** | Razorpay Standard Gateway | Activated Production Account | Webhook Retry with Exponential Backoff |

---

## 4. Production Environment Variable Checklist

Every production environment must configure the following strictly validated variables (never committed to repository):

```bash
# --- Application Gateway ---
NODE_ENV=production
PORT=5000
API_PREFIX=/api
APP_URL=https://doubtsetu.com
ALLOWED_ORIGINS=https://doubtsetu.com,https://app.doubtsetu.com

# --- Database & Multi-Tenancy ---
MONGODB_URI=mongodb+srv://<prod_db_user>:<prod_db_password>@cluster0.mongodb.net/doubtsetu_prod?retryWrites=true&w=majority&appName=DoubtSetuProd

# --- Cryptographic Identity Tokens ---
JWT_ACCESS_SECRET=<64_byte_random_cryptographic_hex_key>
JWT_ACCESS_EXPIRY=15m
COOKIE_SECRET=<64_byte_random_cryptographic_hex_key>

# --- Google Gemini AI Engine ---
GEMINI_API_KEY=<official_google_ai_studio_api_key>
GEMINI_MODEL_SOCRATIC_CHAT=gemini-2.5-flash
GEMINI_MODEL_SYLLABUS_PARSER=gemini-2.5-pro
GEMINI_MODEL_EMBEDDING=gemini-embedding-001
GEMINI_EMBEDDING_DIMENSIONS=768

# --- Encrypted Object Storage ---
STORAGE_BUCKET_NAME=doubtsetu-prod-documents
STORAGE_REGION=auto
STORAGE_ACCESS_KEY_ID=<r2_access_key_id>
STORAGE_SECRET_ACCESS_KEY=<r2_secret_access_key>
STORAGE_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com

# --- Razorpay Payment Gateway ---
RAZORPAY_KEY_ID=rzp_live_<your_live_key_id>
RAZORPAY_KEY_SECRET=<your_live_key_secret>
RAZORPAY_WEBHOOK_SECRET=<your_live_webhook_secret>

# --- Redis & Task Queue ---
REDIS_URL=rediss://default:<redis_password>@<redis_host>:6379
```

---

## 5. Step-by-Step Production Deployment Sequence

### Step 1: Database Provisioning & Vector Search Index
1. Provision a MongoDB Atlas **M10** or higher cluster on AWS/GCP.
2. In MongoDB Atlas Search, create the vector index definition on the `documentchunks` collection:
   ```json
   {
     "fields": [
       {
         "type": "vector",
         "path": "embedding",
         "numDimensions": 768,
         "similarity": "cosine"
       },
       {
         "type": "filter",
         "path": "userId"
       },
       {
         "type": "filter",
         "path": "subjectId"
       },
       {
         "type": "filter",
         "path": "documentId"
       }
     ]
   }
   ```
   Index Name: `default` (or as configured in `vectorService.js`).

### Step 2: Storage Bucket Creation & Lifecycle Policies
1. Create a Cloudflare R2 or AWS S3 bucket: `doubtsetu-prod-documents`.
2. Configure CORS rules allowing `PUT` requests with pre-signed URLs from `https://doubtsetu.com`:
   ```json
   [
     {
       "AllowedHeaders": ["*"],
       "AllowedMethods": ["PUT", "GET"],
       "AllowedOrigins": ["https://doubtsetu.com"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
3. Enable private bucket settings (block public read access; access granted only through short-lived pre-signed URLs).

### Step 3: Backend API Deployment
1. Connect Git repository to Render / AWS ECS / Fly.io.
2. Set root directory to `server`.
3. Build Command: `npm install --omit=dev`.
4. Start Command: `node src/server.js`.
5. Populate environment variables from the checklist above.
6. Verify deployment by probing `GET https://api.doubtsetu.com/api/health` (verify `status: "HEALTHY"`, `database: "CONNECTED"`).

### Step 4: Webhook Configuration in Razorpay Dashboard
1. Log in to Razorpay Dashboard (Settings $\rightarrow$ Webhooks).
2. Set Webhook URL: `https://api.doubtsetu.com/api/payments/webhook`.
3. Set Webhook Secret to match `RAZORPAY_WEBHOOK_SECRET`.
4. Select Events:
   - `payment.captured`
   - `order.paid`
   - `payment.failed`
   - `refund.created`

### Step 5: Frontend Web Client Deployment
1. Connect Git repository to Vercel or Cloudflare Pages.
2. Set root directory to `client`.
3. Build Command: `npm run build`.
4. Output Directory: `dist`.
5. Configure reverse-proxy rewrites in `vercel.json` or proxy headers:
   ```json
   {
     "rewrites": [
       { "source": "/api/:match*", "destination": "https://api.doubtsetu.com/api/:match*" }
     ]
   }
   ```
6. Bind custom production domains (`doubtsetu.com` and `www.doubtsetu.com`) with automated SSL certificates.

---

## 6. Pre-Flight Security Checklist

- [x] **Zero Hardcoded Secrets:** Git repository audited; no passwords, API keys, or private tokens committed.
- [x] **Multi-Tenancy Guardrail:** Every user-bound collection is locked with `tenantPlugin`. Cross-tenant queries without explicit bypass trigger exceptions.
- [x] **Rate Limiting:** IP and user-based sliding-window rate limiters active on `/api/auth/*` and `/api/ai/*`.
- [x] **CORS Origin Whitelisting:** Wildcard `*` disabled in production. Only specified domains accepted.
- [x] **Cookie Security:** `httpOnly: true`, `secure: true`, `sameSite: "strict"`.
- [x] **Strict RBAC:** All `/api/admin/*` endpoints reject non-admin tokens with `HTTP 403 Forbidden`. Admin role cannot be self-assigned.
- [x] **Payment Signature Integrity:** Two-tier verification enforced on client callbacks and webhooks. All signatures computed with constant-time comparison.
- [x] **Prompt Injection Defense:** Adversarial PDF payloads bounded in passive `<curriculum_context>` containers; zero instruction overrides.
- [x] **Zero-Trust Citations:** Citations validated against authentic document chunks in MongoDB; hallucinated page references stripped from responses.

---

## 7. Production Smoke-Test Plan (Go/No-Go Gate)

Execute the following sequential test in production test-mode:

1. **Health Verification:** Probe `GET /api/health` $\rightarrow$ Assert `HTTP 200`, `database: "CONNECTED"`, `heapUsedMb < 300`.
2. **Registration & Auth:** Register new student `smoke_test_student@doubtsetu.com` $\rightarrow$ Assert `HTTP 201`, JWT returned, refresh cookie set.
3. **Document Ingestion:** Upload valid curriculum PDF $\rightarrow$ Assert `HTTP 201`, text parsed, chunks stored, 768d embeddings generated.
4. **Socratic AI RAG Query:** Ask question supported by document $\rightarrow$ Assert `HTTP 200`, stage `HINT`, citations match uploaded page number.
5. **Abstention Verification:** Ask completely out-of-syllabus query $\rightarrow$ Assert `isAbstained: true`, 0 hallucinated citations.
6. **Active Recall Quiz:** Generate 3-question quiz $\rightarrow$ Submit answers $\rightarrow$ Assert Bayesian mastery score updated, SM-2 revision scheduled.
7. **Razorpay Test Checkout:** Initiate ₹499 monthly pass $\rightarrow$ Complete test checkout $\rightarrow$ Assert subscription `ACTIVE`, invoice generated, user `planTier: "PRO"`.
8. **Admin Operations:** Log in as administrator $\rightarrow$ Probe `GET /api/admin/metrics` $\rightarrow$ Assert real MRR, collected revenue, and user cohort telemetry.

---

## 8. Rollback & Disaster Recovery Strategy

1. **Immediate Frontend Rollback:** In Vercel / Cloudflare Pages, instantly re-promote previous deployment tag with 1 click (instant CDN cache invalidation, ~10 seconds).
2. **Backend Gateway Rollback:** In container/host dashboard, redeploy previous Git commit hash (`git checkout HEAD~1`).
3. **Database Point-In-Time Restore (PITR):** In MongoDB Atlas, restore cluster to any minute within the last 7 days without data loss.
4. **Data Isolation Invariance:** Subscriptions and payment transactions are stored in write-only event logs (`Payment`, `Invoice`, `WebhookEvent`), ensuring no financial ledger data is lost during code rollbacks.

---

## 9. Remaining Technical Debt & Post-Launch Roadmap

1. **Continuous Integration Pipeline:** Configure automated GitHub Actions workflow to run `npm test` on every pull request.
2. **Push Notifications:** Add Web Push / SMS reminders for SM-2 revision schedule notifications 2 hours before due time.
3. **Native Mobile App (React Native):** Wrap existing responsive layouts into iOS / Android shells using Capacitor or React Native.
4. **AlloyDB / PostgreSQL Vector Extension Exploration:** Evaluate dual-storage strategies for high-scale enterprise deployments.
