# DOUBTSETU — Enterprise Architecture Specification

> **"Don't Just Find Answers. Understand Them."**

**Category:** AI-Powered Socratic EdTech SaaS  
**Architecture Phase:** Phase 7 (Complete Production Launch & Portfolio Readiness)  
**Status:** Validated & Production Ready (79/79 Automated Tests Passing)  
**Primary Stack:** React (Vite) + JavaScript + Tailwind CSS + Node.js + Express.js + MongoDB Atlas + Google Gemini API

---

## 1. Executive Summary & Product Vision

**DoubtSetu** ("Setu" meaning *bridge* in Sanskrit) is an enterprise-grade AI learning and revision platform architected to eliminate passive rote-memorization and answer-dependency in high-stakes academic preparation.

Unlike conventional conversational chatbots that immediately reveal unverified, out-of-syllabus answers, DoubtSetu operates as an active **Socratic Cognitive Guide**. The platform ingests an examinee's verified curriculum materials (syllabi, lecture notes, textbook PDFs), builds a structured taxonomy of subjects and topics, grounds vector retrieval via **MongoDB Atlas Vector Search**, and leads students through an unyielding **Hint → Explanation → Exam-Grade Answer** cognitive progression.

Coupled with a dynamic **Active Recall Quiz Engine** and an algorithmic **Memory Heatmap** powered by a modified SuperMemo SM-2 decay model, DoubtSetu provides real-time diagnostics on knowledge decay and orchestrates daily adaptive study queues to guarantee exam-day retention.

---

## 2. Master System Architecture

```mermaid
flowchart TB
    subgraph ClientLayer["Frontend Client (React 18 + Vite + Tailwind CSS + Zustand)"]
        UI[User Interface & Dark Theme SaaS]
        ZState[Zustand Client Store]
        SSEClient[Server-Sent Events Stream Reader]
    end

    subgraph Gateway["Express.js API Gateway & Security"]
        SecurityMW[Helmet / Strict CORS / Sanitizers]
        RateLimiter[Redis-Backed Sliding Rate Limiter]
        AuthMW[JWT & HttpOnly Cookie Rotation]
        Validator[Joi / Zod Request Validator]
    end

    subgraph BusinessLayer["Modular Business Services"]
        UserSvc[User & Profile Service]
        DocSvc[Document & Syllabus Service]
        AISvc[Socratic RAG Orchestrator]
        QuizSvc[Quiz & Recall Service]
        MasterySvc[Mastery & Spaced Repetition]
        BillSvc[Razorpay Billing Service]
        AdminSvc[Audit & Observability Service]
    end

    subgraph QueueLayer["Asynchronous Task Infrastructure"]
        Redis[(Redis Cluster / Upstash)]
        DocQueue[[BullMQ: Document Processing]]
        EmbedQueue[[BullMQ: Batch Embeddings]]
        DecayQueue[[BullMQ: Daily Memory Decay]]
        Worker[Dedicated Node.js Worker Process]
    end

    subgraph DataStorage["Storage & Retrieval Layer"]
        MongoDB[(MongoDB Atlas DB - 19 Collections)]
        AtlasVector[(MongoDB Atlas Vector Search - 768d)]
        ObjectStorage[(Cloud Object Storage: S3 / Cloudflare R2)]
    end

    subgraph ExternalServices["External Cloud Integrations"]
        GeminiFlash[Google Gemini 2.5 Flash - Socratic & Quiz]
        GeminiPro[Google Gemini 2.5 Pro - Syllabus Parser]
        GeminiEmbed[Google gemini-embedding-001 - MRL 768d]
        RazorpayGW[Razorpay Payments & Webhooks]
    end

    %% Client Communication
    UI <--> ZState
    UI -->|HTTPS REST| SecurityMW
    SSEClient <-->|SSE Stream /api/ai/ask| AISvc
    UI -->|Direct Upload via Pre-signed URL| ObjectStorage

    %% Gateway Routing
    SecurityMW --> RateLimiter --> AuthMW --> Validator
    Validator --> UserSvc & DocSvc & AISvc & QuizSvc & MasterySvc & BillSvc & AdminSvc

    %% Service Operations
    UserSvc --> MongoDB
    DocSvc --> MongoDB
    DocSvc -->|Enqueue Ingestion Job| DocQueue
    DocQueue --> Redis
    EmbedQueue --> Redis
    DecayQueue --> Redis
    Redis --> Worker

    %% Worker Execution
    Worker -->|Stream Raw PDF| ObjectStorage
    Worker -->|Tier 1: pdf-parse / Tier 2: OCR Fallback| Worker
    Worker -->|Extract Hierarchy| GeminiPro
    Worker -->|Batch Embeddings| GeminiEmbed
    Worker -->|Store Chunks & Embeddings| MongoDB
    Worker -->|Index 768d Vectors| AtlasVector

    %% RAG Socratic Query
    AISvc -->|Query Embedding| GeminiEmbed
    AISvc -->|knnBeta Compound Filter Search| AtlasVector
    AISvc -->|Grounded Context + Prompt FSM| GeminiFlash
    GeminiFlash -->|Streamed Tokens| AISvc

    %% Mastery & Billing
    QuizSvc --> MongoDB
    QuizSvc --> MasterySvc
    MasterySvc --> MongoDB
    BillSvc --> RazorpayGW
    BillSvc --> MongoDB
```

---

## 3. Architecture Documentation Suite

The complete Phase 1 specification consists of 12 detailed technical documents inside the [docs/](file:///d:/Project/DoubtSetu/docs) directory:

| Document | Title | Primary Focus & Contents |
| :--- | :--- | :--- |
| **[01-product-requirements.md](file:///d:/Project/DoubtSetu/docs/01-product-requirements.md)** | **Product Requirements Document (PRD)** | User personas, problem statement, value proposition, 9 functional requirement modules, NFRs, Free vs. Pro matrix, and product risks. |
| **[02-system-architecture.md](file:///d:/Project/DoubtSetu/docs/02-system-architecture.md)** | **System Architecture Specification** | Modular monolith design, 7 formal Mermaid diagrams (High-level, Auth lifecycle, PDF pipeline, RAG pipeline, Socratic FSM, Quiz flow, Payment lifecycle). |
| **[03-database-design.md](file:///d:/Project/DoubtSetu/docs/03-database-design.md)** | **Database Design & Schema Blueprint** | Complete specifications for all 19 MongoDB collections, field validations, indexes, ER diagram, and Atlas Vector Search index definition. |
| **[04-api-specification.md](file:///d:/Project/DoubtSetu/docs/04-api-specification.md)** | **REST API Specification** | Standard request/response envelopes, RFC 7807 error schema, full endpoint contracts across all modules, query params, and SSE streaming. |
| **[05-ai-rag-architecture.md](file:///d:/Project/DoubtSetu/docs/05-ai-rag-architecture.md)** | **AI & RAG Architecture** | Semantic chunking (600 tokens/100 overlap), `gemini-embedding-001` (MRL 768d), Atlas compound pre-filtering, Gemini 2.5 Flash/Pro, prompt injection defense, and citation guardrails. |
| **[06-learning-engine.md](file:///d:/Project/DoubtSetu/docs/06-learning-engine.md)** | **Socratic Engine & Mastery Algorithm** | Three-tier Socratic state machine, Bayesian Laplace smoothed mastery formulas, speed modifiers, SM-2 memory decay curves, and tamper-proof quiz generation. |
| **[07-ui-ux-blueprint.md](file:///d:/Project/DoubtSetu/docs/07-ui-ux-blueprint.md)** | **Frontend UI/UX Blueprint** | Premium dark SaaS visual design system (`#080C14` / `#6366F1`), 4 core design archetypes (Dashboard, AI Tutor, Heatmap, Admin), responsive rules, and 26-page site map. |
| **[08-security-architecture.md](file:///d:/Project/DoubtSetu/docs/08-security-architecture.md)** | **Security & Privacy Architecture** | Defense-in-depth posture, bcrypt (12 rounds), HttpOnly cookie rotation with family breach detection, Helmet/CORS, pre-signed S3 URLs, HMAC verification, and audit logs. |
| **[09-saas-billing-design.md](file:///d:/Project/DoubtSetu/docs/09-saas-billing-design.md)** | **SaaS Billing & Subscriptions** | Razorpay prepaid passes (30-day / 365-day), zero-trust server-side signature verification, webhook idempotency engine, and grace period handling. |
| **[10-testing-strategy.md](file:///d:/Project/DoubtSetu/docs/10-testing-strategy.md)** | **Testing Strategy & QA** | Vitest unit tests, Supertest API integration tests, tenant isolation suites, citation grounding evaluations, and end-to-end Critical User Journeys (CUJs). |
| **[11-implementation-roadmap.md](file:///d:/Project/DoubtSetu/docs/11-implementation-roadmap.md)** | **Implementation Roadmap** | 5 phased engineering milestones, prioritized implementation checklist (P0/P1/P2), dependency graph, and Phase 1 quality gate verification. |
| **[12-architecture-decisions.md](file:///d:/Project/DoubtSetu/docs/12-architecture-decisions.md)** | **Architecture Decision Records (ADRs)** | 12 formal Michael Nygard ADRs (ADR-001 through ADR-012) documenting technology trade-offs, options considered, and approved decisions. |

---

## 4. Implementation Checklist & Phase Gates

| Feature / Deliverable | Priority | Target Phase | Dependencies | Acceptance Criteria | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Architecture Specification Suite** | **P0** | Phase 1 | Master Prompt | All 12 docs + README written, validated, and cross-referenced. | **COMPLETED** |
| **Mongoose Schemas (19 Collections)** | **P0** | Phase 2 | Doc 03 | Validations, indexes, and `userId` tenant plugin active. | **COMPLETED** |
| **Auth Gateway (JWT + Rotation)** | **P0** | Phase 2 | Schemas | HttpOnly cookies, family breach revocation, bcrypt 12. | **COMPLETED** |
| **React + Vite Frontend Foundation** | **P0** | Phase 2 | React + Tailwind | Deep navy & violet design system, responsive layouts. | **COMPLETED** |
| **Vitest Backend Automated Tests** | **P0** | Phase 2 | Express & Mongoose | 14/14 automated tests passing (Auth, RBAC, Tenant). | **COMPLETED** |
| **PDF Upload & Signature Validation** | **P0** | Phase 3 | Express & Multer | Magic-byte verification (`%PDF-`), SHA-256 duplicate rejection. | **COMPLETED** |
| **PDF Extraction & OCR Fallback** | **P0** | Phase 3 | `pdf-parse` + Tesseract | Page-by-page text parsing, text density detection, OCR fallback. | **COMPLETED** |
| **Semantic & Hierarchy Chunking** | **P0** | Phase 3 | Chunking Service | 600-token target, 100-token overlap, pageStart/End preservation. | **COMPLETED** |
| **Gemini 768d Vector Embeddings** | **P0** | Phase 3 | `gemini-embedding-001` | Normalized 768d MRL embeddings, batch generation. | **COMPLETED** |
| **Syllabus Hierarchy Extractor** | **P0** | Phase 3 | Gemini 2.5 Pro / Flash | Structured JSON output (`Subject` → `Unit` → `Topic`). | **COMPLETED** |
| **Atlas Vector Search & Tenant Isolation** | **P0** | Phase 3 | MongoDB Atlas Search | Compound filter on `userId`, in-memory cosine fallback. | **COMPLETED** |
| **Interactive Documents & Syllabus UI** | **P0** | Phase 3 | React + Tailwind | Real upload dropzone, status polling, syllabus hierarchy tree. | **COMPLETED** |
| **Phase 3 Automated Test Suite** | **P0** | Phase 3 | Vitest + Supertest | 16/16 test scenarios passing (30/30 suite total). | **COMPLETED** |
| **Socratic AI Engine & State Machine** | **P0** | Phase 4 | Atlas Vector Search | Hint/Explain/Answer stages, direct exam answer override. | **COMPLETED** |
| **Citation & Grounding Guardrail** | **P0** | Phase 4 | Socratic Engine | Zero-trust DB matching, strips hallucinations, abstention. | **COMPLETED** |
| **Conversation Persistence & Context** | **P0** | Phase 4 | Mongoose Schemas | Multi-turn CRUD, rolling context window, user isolation. | **COMPLETED** |
| **AI Usage Telemetry & Quota Guard** | **P0** | Phase 4 | UsageLog Collection | Token tracking, latency, Free (20) & Pro (500) quota checks. | **COMPLETED** |
| **Interactive Socratic AI Tutor UI** | **P0** | Phase 4 | React + Tailwind | Responsive chat viewport, stage stepper, source citation modal. | **COMPLETED** |
| **Phase 4 Automated Test Suite** | **P0** | Phase 4 | Vitest + Supertest | 15/15 test scenarios passing (45/45 suite total). | **COMPLETED** |
| **Quiz Generator & Provenance** | **P0** | Phase 5 | Document Chunks | Gemini MCQs with distractors, chunk and page provenance. | **COMPLETED** |
| **Interactive Quiz Engine & Modes** | **P0** | Phase 5 | QuizSet & Attempts | Practice & Timed Exam modes, answer concealment before submit. | **COMPLETED** |
| **Bayesian Mastery Score Engine** | **P0** | Phase 5 | Beta-Binomial | Laplace smoothed posterior $P = (C+\alpha)/(N+\alpha+\beta)$, 5 tiers. | **COMPLETED** |
| **SuperMemo SM-2 Spaced Repetition** | **P0** | Phase 5 | Mastery Engine | 6-tier recall quality $q \in [0, 5]$, interval expansion, EF $\ge 1.3$. | **COMPLETED** |
| **Interactive Memory Heatmap UI** | **P0** | Phase 5 | Mastery Engine | 5-tier colored matrix, SM-2 due queue, 14-day retention forecast. | **COMPLETED** |
| **Phase 5 Automated Test Suite** | **P0** | Phase 5 | Vitest + Supertest | 19/19 test scenarios passing (64/64 suite total). | **COMPLETED** |
| **Razorpay Prepaid Pass Billing** | **P0** | Phase 6 | Auth & Users | Order creation, HMAC verification, webhook idempotency. | **COMPLETED** |
| **Centralized Entitlement & Quotas**| **P0** | Phase 6 | Subscriptions | Backend plan gates, non-destructive expiry, live usage tracking. | **COMPLETED** |
| **Admin Control Center & Telemetry**| **P0** | Phase 6 | Admin APIs | User suspension, role management, MRR & platform telemetry. | **COMPLETED** |
| **Customer Billing Dashboard UI** | **P0** | Phase 6 | React + Tailwind | Plan comparison, Razorpay checkout, live quotas, invoice ledger. | **COMPLETED** |
| **Phase 6 Automated Test Suite** | **P0** | Phase 6 | Vitest + Supertest | 15/15 test scenarios passing (79/79 suite total). | **COMPLETED** |
| **Production Launch & Readiness Audit**| **P0** | Phase 7 | All Services | Full platform verification, 79/79 tests, deployment runbook. | **COMPLETED** |

---

## 5. Technology Stack Summary

* **Frontend**: React 18, Vite, JavaScript (ESM), Tailwind CSS, Framer Motion, Zustand, Lucide React, KaTeX.
* **Backend API**: Node.js v20+, Express.js, Helmet, CORS, Joi/Zod, Server-Sent Events (SSE).
* **Database & Vector Search**: MongoDB Atlas (v7.0+), Mongoose v8.x, MongoDB Atlas Vector Search (768 dimensions, Lucene index).
* **AI & Document Intelligence**: Google Gemini API (`gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-embedding-001` via MRL 768d), `pdf-parse`, `tesseract.js` / Gemini Multimodal Vision.
* **Background Jobs & Cache**: Redis v7+, BullMQ (dedicated worker process).
* **Storage**: AWS S3 or Cloudflare R2 via pre-signed PUT/GET URLs.
* **Payment Gateway**: Razorpay (Prepaid passes, Webhooks, HMAC-SHA256 signature verification).
* **Testing**: Vitest, Supertest, MongoDB Memory Server.

---

## 6. Phase 1 Quality Gate Verification

Before advancing to Phase 2 (Implementation), the following architectural guarantees have been satisfied:
1. **Zero Undocumented Assumptions**: Every database collection, API endpoint, token format, mathematical formula, and cloud integration is explicitly specified.
2. **Pedagogical Integrity**: The AI architecture enforces Socratic hints, prevents instant cheating, and mandates citation verification against uploaded notes.
3. **Multi-Tenant Security**: Zero-trust tenant isolation is enforced at the schema, query, and storage levels.
4. **Production Viability**: Heavy compute tasks are isolated from user-facing APIs using BullMQ and pre-signed S3 uploads.
5. **No Premature Source Code Generated**: Phase 1 establishes the complete blueprint; Phase 2 implementation will commence upon explicit stakeholder approval.
