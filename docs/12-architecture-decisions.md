# DOUBTSETU — Architecture Decision Records (ADRs)

**Document Reference:** `DOC-ADR-012`  
**Version:** 1.0.0  
**Format:** Michael Nygard ADR Template  
**Status:** All ADRs Accepted & Approved for Phase 1

---

## Index of Architecture Decision Records

* [ADR-001: Modular Monolith vs. Microservices Architecture](#adr-001-modular-monolith-vs-microservices-architecture)
* [ADR-002: Pure JavaScript Stack (ESM) over TypeScript](#adr-002-pure-javascript-stack-esm-over-typescript)
* [ADR-003: MongoDB Atlas Vector Search vs. Dedicated Vector DB](#adr-003-mongodb-atlas-vector-search-vs-dedicated-vector-db)
* [ADR-004: Google Gemini API & Environment-Driven Model Registry (`gemini-2.5-flash` & `gemini-embedding-001`)](#adr-004-google-gemini-api--environment-driven-model-registry-gemini-25-flash--gemini-embedding-001)
* [ADR-005: Server-Sent Events (SSE) for Real-Time AI Generation](#adr-005-server-sent-events-sse-for-real-time-ai-generation)
* [ADR-006: HttpOnly Secure Cookie Refresh Token with Rotation](#adr-006-httponly-secure-cookie-refresh-token-with-rotation)
* [ADR-007: Direct Client Upload to Object Storage via Pre-signed URLs](#adr-007-direct-client-upload-to-object-storage-via-pre-signed-urls)
* [ADR-008: BullMQ + Redis for Heavy Asynchronous Background Work](#adr-008-bullmq--redis-for-heavy-asynchronous-background-work)
* [ADR-009: Razorpay Prepaid Fixed-Validity Passes vs. Recurring e-Mandates](#adr-009-razorpay-prepaid-fixed-validity-passes-vs-recurring-e-mandates)
* [ADR-010: Hybrid Two-Tier PDF Text & OCR Fallback Pipeline](#adr-010-hybrid-two-tier-pdf-text--ocr-fallback-pipeline)
* [ADR-011: Strict Socratic Cognitive FSM with Deterministic Abstention](#adr-011-strict-socratic-cognitive-fsm-with-deterministic-abstention)
* [ADR-012: Bayesian Laplace Smoothing & Modified SM-2 Memory Decay](#adr-012-bayesian-laplace-smoothing--modified-sm-2-memory-decay)

---

### ADR-001: Modular Monolith vs. Microservices Architecture
* **Status**: Accepted
* **Context**: We need an architecture that supports rapid engineering velocity, low operational overhead, and robust domain boundaries for DoubtSetu's MVP and growth phases.
* **Options Considered**: 
  1. Distributed Microservices (Auth, Document, AI, Quiz services separate).
  2. Unstructured Monolith.
  3. Event-Driven Modular Monolith.
* **Decision**: Adopt an **Event-Driven Modular Monolith** where business services are cleanly separated into domain modules within a single repository, sharing a common database and message queue. Heavy asynchronous tasks (OCR, PDF parsing, embedding generation, decay crons) run in an isolated worker process sharing the codebase.
* **Consequences**:
  - *Positive*: Zero network serialization latency between services; simplified single-pipeline CI/CD; trivial local developer setup; lower hosting costs.
  - *Negative*: Codebase discipline is required to avoid circular domain dependencies.

---

### ADR-002: Pure JavaScript Stack (ESM) over TypeScript
* **Status**: Accepted
* **Context**: The project specification mandates pure JavaScript (React + Vite on frontend, Node.js + Express on backend). We need to maintain high runtime safety without TypeScript compilation layers.
* **Options Considered**:
  1. TypeScript everywhere.
  2. Pure JavaScript (ESM) with JSDoc typing + Joi/Zod runtime boundary validation.
* **Decision**: Enforce modern ES Modules (Node.js native `import/export`) combined with strict runtime request schema validation (Joi/Zod) and defensive Mongoose schema casting.
* **Consequences**:
  - *Positive*: Instant Vite build times; zero transpilation friction on backend; completely complies with core project constraints.
  - *Negative*: Requires comprehensive unit test suites to catch type mismatch errors before production.

---

### ADR-003: MongoDB Atlas Vector Search vs. Dedicated Vector DB
* **Status**: Accepted
* **Context**: DoubtSetu requires low-latency vector similarity retrieval that strictly filters by `userId`, `subjectId`, and `topicId`.
* **Options Considered**:
  1. Dedicated Vector Database (Pinecone, Qdrant, Milvus).
  2. MongoDB Atlas Vector Search (Integrated Lucene k-NN).
* **Decision**: Utilize **MongoDB Atlas Vector Search**.
* **Consequences**:
  - *Positive*: Single database cluster for both relational metadata and dense vectors; eliminates dual-write synchronization bugs; native compound metadata pre-filtering on `userId`; lower infrastructure bill.
  - *Negative*: Atlas Vector Search indexes take a few seconds to update after insertion, which is handled gracefully by our background BullMQ queue.

---

### ADR-004: Google Gemini API & Environment-Driven Model Registry (`gemini-2.5-flash` & `gemini-embedding-001`)
* **Status**: Accepted (Audited & Updated)
* **Context**: We need high-speed, cost-effective multimodal LLMs capable of real-time Socratic streaming, structured JSON extraction, and 768-dimensional document retrieval. Following an official API audit, Google deprecated legacy `text-embedding-004`, succeeding it with `gemini-embedding-001`. Furthermore, hardcoding model strings introduces fragility.
* **Options Considered**:
  1. OpenAI (GPT-4o + text-embedding-3-small).
  2. Google Gemini legacy models (`gemini-1.5-flash`, `gemini-1.5-pro`, `text-embedding-004`).
  3. Google Gemini active models (`gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-embedding-001`) with centralized environment configuration.
* **Decision**: Adopt Google Gemini API using `@google/generative-ai` with a centralized model registry (`src/config/aiConfig.js`):
  - `gemini-embedding-001` configured with Matryoshka Representation Learning (MRL) to output `768` dimensions, matching our MongoDB Atlas Vector Search index.
  - `gemini-2.5-flash` (or `gemini-2.0-flash`) for low-latency Socratic tutoring and quiz generation.
  - `gemini-2.5-pro` for high-fidelity hierarchical syllabus taxonomy parsing.
  - All model identifiers, dimensions, and temperature parameters are dynamically resolved via environment variables (`GEMINI_MODEL_SOCRATIC_CHAT`, `GEMINI_MODEL_EMBEDDING`, etc.).
* **Consequences**:
  - *Positive*: Sub-second time-to-first-token; 100% vector dimension alignment (768d); zero code churn upon future model upgrades; resilience against retirement cycles.
  - *Negative*: External API dependency requiring robust retry policies and circuit breakers.

---

### ADR-005: Server-Sent Events (SSE) for Real-Time AI Generation
* **Status**: Accepted
* **Context**: Socratic tutoring responses require real-time token delivery to prevent gateway timeouts and enhance perceived speed.
* **Options Considered**:
  1. Synchronous REST POST (Wait for full completion).
  2. Full-duplex WebSockets.
  3. Server-Sent Events (SSE) over HTTP.
* **Decision**: Implement **Server-Sent Events (SSE)** for `/api/ai/ask`.
* **Consequences**:
  - *Positive*: Unidirectional HTTP-native protocol; trivial integration with React `EventSource` / fetch reader; traverses corporate firewalls effortlessly; automatically avoids cloud serverless timeout limits.
  - *Negative*: Connection management requires explicit cleanup on client navigation.

---

### ADR-006: HttpOnly Secure Cookie Refresh Token with Rotation
* **Status**: Accepted
* **Context**: Single Page Applications (SPAs) are vulnerable to Cross-Site Scripting (XSS) if tokens are stored in `localStorage`.
* **Options Considered**:
  1. Tokens stored in browser `localStorage`.
  2. Short-lived in-memory Access Token + `HttpOnly`, `Secure`, `SameSite=Strict` Cookie Refresh Token.
* **Decision**: Adopt the short-lived in-memory Access Token + HttpOnly Refresh Token architecture with family breach revocation.
* **Consequences**:
  - *Positive*: Complete immunity to JavaScript-based XSS token theft; automated rotation prevents replay attacks.
  - *Negative*: Requires proper CORS `credentials: true` configuration across frontend and backend domains.

---

### ADR-007: Direct Client Upload to Object Storage via Pre-signed URLs
* **Status**: Accepted
* **Context**: Ingesting 25MB–50MB PDF files through the Express API server exhausts event loop bandwidth and increases server memory footprints.
* **Options Considered**:
  1. Express Multipart upload with `multer` to server disk.
  2. Direct client-to-bucket upload using S3/R2 pre-signed PUT URLs.
* **Decision**: Implement **Pre-signed S3/R2 PUT URLs**.
* **Consequences**:
  - *Positive*: Express server never touches raw binary streams; uploads scale infinitely; reduced server bandwidth and memory requirements.
  - *Negative*: Requires an extra handshake API call (`POST /api/documents/upload-intent` followed by `POST /api/documents/confirm-upload`).

---

### ADR-008: BullMQ + Redis for Heavy Asynchronous Background Work
* **Status**: Accepted
* **Context**: PDF text parsing, OCR fallback, vector generation, and midnight memory decay are computationally intensive operations that must never block user-facing HTTP traffic.
* **Options Considered**:
  1. In-process Node.js `EventEmitter` / timers.
  2. External Queue: BullMQ with managed Redis (e.g. Upstash or Redis Cloud).
* **Decision**: Adopt **BullMQ on Redis** with a dedicated worker process.
* **Consequences**:
  - *Positive*: Persistent queue; automatic retries with exponential backoff; dead-letter queues; rate-limited workers.
  - *Negative*: Adds Redis to the infrastructure stack.

---

### ADR-009: Razorpay Prepaid Fixed-Validity Passes vs. Recurring e-Mandates
* **Status**: Accepted
* **Context**: Indian Reserve Bank (RBI) regulations mandate multi-factor authentication (AFA) and strict registration guidelines for recurring e-Mandates, causing high drop-off rates in consumer EdTech.
* **Options Considered**:
  1. Razorpay Recurring Subscriptions API (Auto-debit).
  2. Razorpay One-Time Prepaid Access Passes (30-day and 365-day fixed validity).
* **Decision**: Utilize **Prepaid Fixed-Validity Passes** with automated renewal reminders.
* **Consequences**:
  - *Positive*: Near 100% payment checkout success rates; supports all Indian payment modes (UPI Intent, QR, NetBanking, Debit/Credit Cards); straightforward refund and extension logic.
  - *Negative*: Requires proactive reminder notifications to drive renewals.

---

### ADR-010: Hybrid Two-Tier PDF Text & OCR Fallback Pipeline
* **Status**: Accepted
* **Context**: Students upload both clean digital PDFs (e.g. NCERT textbooks) and scanned/photocopied coaching notes. Running OCR on everything is expensive and slow; ignoring scans breaks the product.
* **Options Considered**:
  1. Digital text extraction only (`pdf-parse`).
  2. Full OCR on every page (`tesseract.js`).
  3. Hybrid two-tier heuristic pipeline.
* **Decision**: Implement a **Two-Tier Ingestion Pipeline**:
  - Tier 1: Fast digital text extraction via `pdf-parse`. If text density > 100 chars/page, accept immediately.
  - Tier 2: If text density < 100 chars/page (scanned), dispatch pages to Google Cloud Vision or Gemini multimodal vision OCR worker.
* **Consequences**:
  - *Positive*: Digital PDFs process in < 5 seconds; scanned PDFs are handled accurately without user intervention.
  - *Negative*: Variable ingestion times depending on document type.

---

### ADR-011: Strict Socratic Cognitive FSM with Deterministic Abstention
* **Status**: Accepted
* **Context**: Open-ended conversational chatbots hallucinate, wander outside the syllabus, and spoon-feed answers.
* **Options Considered**:
  1. Generic system-prompted chat.
  2. Finite State Machine (Hint → Explain → Answer) with mathematical retrieval threshold abstention.
* **Decision**: Implement a **Stateful Socratic FSM** with mandatory context grounding and deterministic abstention when cosine similarity < 0.72.
* **Consequences**:
  - *Positive*: Guaranteed academic integrity; eliminates syllabus hallucinations; trains active recall.
  - *Negative*: Requires UX micro-copy educating students who initially expect instant answers.

---

### ADR-012: Bayesian Laplace Smoothing & Modified SM-2 Memory Decay
* **Status**: Accepted
* **Context**: Naive percentage scoring creates false mastery (1/1 correct = 100%). Static scores do not reflect natural cognitive memory decay.
* **Options Considered**:
  1. Static average score.
  2. Dynamic Bayesian Laplace smoothed score combined with an adjusted Ebbinghaus SM-2 exponential decay curve.
* **Decision**: Implement **Bayesian Laplace Smoothing** ($M_0$) modulated by response latency ($S$) and daily logarithmic decay ($M(t) = M_0 \cdot \exp(-\frac{\lambda \cdot \Delta t}{I \cdot EF})$).
* **Consequences**:
  - *Positive*: Transparent, mathematically rigorous; prevents unearned high scores; surfaces decaying topics accurately.
  - *Negative*: Requires daily background cron jobs to compute decay.
