# DOUBTSETU — Implementation Roadmap & Execution Checklist

**Document Reference:** `DOC-ENG-011`  
**Version:** 1.0.0  
**Methodology:** Iterative Agile Sprints (Milestones 1–5)  
**Primary Deliverables:** Complete Production-Ready MERN + Gemini SaaS

---

## 1. Phased Engineering Milestones

```
Milestone 1: Foundation & Identity (Sprint 1-2)
  └── Database Schemas, Auth JWT + Rotation, Security Middleware, API Shell

Milestone 2: Document Ingestion & Vector Search (Sprint 3-4)
  └── S3 Direct Upload, BullMQ Worker, PDF Parser + OCR, Gemini Embeddings, Atlas Search

Milestone 3: Socratic AI & RAG Engine (Sprint 5-6)
  └── SSE Streaming, Socratic Prompt FSM, Grounding Verifier, Citation Parser

Milestone 4: Memory Heatmap & Active Recall (Sprint 7-8)
  └── Quiz Engine, Bayesian Mastery Formula, SM-2 Decay Cron, Interactive Heatmap UI

Milestone 5: Billing, Admin Operations & Launch Gate (Sprint 9-10)
  └── Razorpay Order Flow & Webhooks, Admin Portal, Telemetry, Vitest/Supertest E2E
```

---

## 2. Comprehensive Implementation Checklist

| Feature | Priority | Phase | Dependencies | Acceptance Criteria | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Architecture Specification Suite** | **P0** | Phase 1 | Master Prompt | All 12 docs + README authored, validated, and linked. | **COMPLETED** |
| **Mongoose Schemas (19 Collections)** | **P0** | Phase 2 | Architecture Doc 03 | Validations, indexes, and `userId` tenant plugin active. | **COMPLETED** |
| **Auth Gateway (JWT + Rotation)** | **P0** | Phase 2 | Mongoose Schemas | HttpOnly cookies, family breach revocation, bcrypt 12. | **COMPLETED** |
| **Security & Rate Limiting** | **P0** | Phase 2 | Express Server | Helmet, CORS whitelist, sliding-window rate limiters. | **COMPLETED** |
| **Vitest Backend Test Suites** | **P0** | Phase 2 | Express & Mongoose | 14/14 automated tests passing (Auth, RBAC, Tenant). | **COMPLETED** |
| **React + Vite Frontend Foundation** | **P0** | Phase 2 | React + Tailwind | Deep navy & violet design system, responsive layouts. | **COMPLETED** |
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
| **AI Question Generator & Provenance** | **P0** | Phase 5 | Document Chunks | Gemini MCQs with distractors, chunk and page provenance. | **COMPLETED** |
| **Interactive Quiz Engine & Modes** | **P0** | Phase 5 | QuizSet & Attempts | Practice & Timed Exam modes, answer concealment before submit. | **COMPLETED** |
| **Bayesian Mastery Score Engine** | **P0** | Phase 5 | Beta-Binomial | Laplace smoothed posterior $P = (C+\alpha)/(N+\alpha+\beta)$, 5 tiers. | **COMPLETED** |
| **SuperMemo SM-2 Spaced Repetition** | **P0** | Phase 5 | Mastery Engine | 6-tier recall quality $q \in [0, 5]$, interval expansion, EF $\ge 1.3$. | **COMPLETED** |
| **Interactive Memory Heatmap & Queue** | **P0** | Phase 5 | Mastery Engine | 5-tier colored matrix, SM-2 due queue, 14-day retention forecast. | **COMPLETED** |
| **Phase 5 Automated Test Suite** | **P0** | Phase 5 | Vitest + Supertest | 19/19 test scenarios passing (64/64 suite total). | **COMPLETED** |
| **Razorpay Prepaid Pass Billing** | **P0** | Phase 6 | Auth & Users | Order creation, HMAC verification, webhook idempotency. | **COMPLETED** |
| **Centralized Entitlement & Quotas**| **P0** | Phase 6 | Subscriptions | Backend plan gates, non-destructive expiry, live usage tracking. | **COMPLETED** |
| **Admin Control Center & Telemetry**| **P0** | Phase 6 | Admin APIs | User suspension, role management, MRR & platform telemetry. | **COMPLETED** |
| **Customer Billing Dashboard UI** | **P0** | Phase 6 | React + Tailwind | Plan comparison, Razorpay checkout, live quotas, invoice ledger. | **COMPLETED** |
| **Phase 6 Automated Test Suite** | **P0** | Phase 6 | Vitest + Supertest | 15/15 test scenarios passing (79/79 suite total). | **COMPLETED** |

---

## 3. Dependency Graph & Critical Path

```mermaid
flowchart TD
    M1[Architecture & Schemas] --> M2[Auth & Security Gateway]
    M2 --> M3[Pre-signed Storage & BullMQ Worker]
    M3 --> M4[PDF Ingestion & OCR Fallback]
    M4 --> M5[Gemini Syllabus Extraction]
    M4 --> M6[Semantic Chunking & Embedding 004]
    M6 --> M7[MongoDB Atlas Vector Search]
    M7 --> M8[Socratic RAG Orchestrator]
    M8 --> M9[Citation & Grounding Guardrail]
    M6 --> M10[Quiz Generator]
    M10 --> M11[Mastery & Spaced Repetition Engine]
    M11 --> M12[Memory Heatmap UI]
    M11 --> M13[Daily Study Planner]
    M2 --> M14[Razorpay Billing & Webhooks]
    M8 & M11 & M14 --> M15[Full Platform Testing & Launch]
```

---

## 4. Launch Readiness Criteria (Phase 1 Quality Gate)

* [x] **Product Requirements Document** complete with personas, metrics, and risk analysis.
* [x] **System Architecture** specified as a modular monolith with 7 Mermaid diagrams.
* [x] **Database Design** defined for all 19 collections with field validation and Atlas vector index.
* [x] **REST API Specification** complete with request/response envelopes, status codes, and rate limits.
* [x] **AI & RAG Architecture** grounded with `gemini-embedding-001` (MRL 768d), `gemini-2.5-flash`, and citation verification.
* [x] **Learning Engine** designed with mathematical mastery formulas, Bayesian priors, and SM-2 decay.
* [x] **UI/UX Blueprint** established across the 4 primary design archetypes with a 26-page site map.
* [x] **Security Architecture** engineered with JWT/HttpOnly cookie rotation, RBAC, and S3 pre-signed URLs.
* [x] **Billing Design** completed with Razorpay order flow, webhook idempotency, and entitlement rules.
* [x] **Testing Strategy** defined with Vitest, Supertest, grounding metrics, and acceptance criteria.
* [x] **Architecture Decision Records (ADRs)** documented with formal technical justifications.
