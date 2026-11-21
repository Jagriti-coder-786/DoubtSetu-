# DOUBTSETU — Phase 4 Implementation Specification
## Gemini AI Integration, Advanced RAG Engine & Socratic AI Tutor

**Document Reference:** `DOC-IMP-PHASE4`  
**Status:** **IMPLEMENTED & VERIFIED**  
**Dependencies:** Phase 2 (Authentication & Schemas), Phase 3 (PDF Ingestion & Embeddings)  
**Stack:** React 18 + Vite + Tailwind CSS + Node.js (ESM) + Express.js + Google Gemini API + MongoDB Atlas Vector Search  

---

### 1. Architectural Overview

Phase 4 transforms DoubtSetu into a verified, source-grounded Socratic academic tutor. Students can converse with the AI tutor, which retrieves relevant curriculum chunks from their own uploaded PDFs using 768-dimensional vector embeddings, applies cognitive stage scaffolding (`HINT` $\rightarrow$ `EXPLANATION` $\rightarrow$ `ANSWER`), authoritatively cross-references citations against database records, and prevents hallucinations by strictly abstaining when curriculum grounding is insufficient.

```
STUDENT QUERY ──> Tenant Auth & Quota Guard ──> 768d Query Vector
                                                      │
                                                      ▼
                                       Atlas Vector Retrieval ($vectorSearch)
                                       Compound Filter: { userId, isArchived: false }
                                                      │
                     ┌────────────────────────────────┴────────────────────────────────┐
                     ▼                                                                 ▼
           Cosine Score < 0.40                                               Cosine Score >= 0.40
        (Out of Syllabus / Unverified)                                     (Relevant Curriculum Grounded)
                     │                                                                 │
                     ▼                                                                 ▼
           [Pedagogical Abstention]                                         [Context Assembly & Delimitation]
        "Uploaded curriculum documents                                       (<curriculum_context> Anti-Injection)
         do not contain verified context."                                             │
                                                                                       ▼
                                                                            [Socratic Stage Guidelines]
                                                                          (HINT / EXPLANATION / ANSWER)
                                                                                       │
                                                                                       ▼
                                                                            [Gemini 2.5 Flash Generation]
                                                                                       │
                                                                                       ▼
                                                                           [Authoritative Citation Engine]
                                                                         (Match Chunk IDs & Strip Hallucinations)
                                                                                       │
                                                                                       ▼
                                                                           [Message & UsageLog Persistence]
```

---

### 2. Implemented Modules & Services

#### Module 1: Centralized Gemini Client (`server/src/services/geminiService.js`)
- Server-side integration with `@google/generative-ai`.
- Environment-configured model selection: `gemini-2.5-flash` for high-throughput Socratic chat, `gemini-2.5-pro` for curriculum parsing.
- Error classification: `RATE_LIMIT_EXCEEDED` (429), `INVALID_API_KEY` (401), `AI_TIMEOUT` (504), `MODEL_UNAVAILABLE` (503).
- Exponential backoff retry handler (2 attempts).
- Deterministic offline simulation for headless CI and local development without exposed API keys.

#### Module 2: Advanced RAG Engine & Context Builder (`server/src/services/ragService.js`)
- Vector similarity search via `searchSimilarChunks` with compound isolation filter on `{ userId, isArchived: false }`.
- Relevance evaluation: minimum cosine threshold of $0.40$ (dense neural mode) / $0.12$ (offline feature-hashing mode).
- **Pedagogical Abstention**: When relevance is insufficient, the system returns `isAbstained: true` and the official abstention response rather than hallucinating answers.
- Chunk deduplication and top-K ranking ($K=4$, token budget $\le 2500$ tokens).
- Anti-Prompt-Injection defense: Encapsulates curriculum excerpts in `<curriculum_context>` XML tags and instructs the model that student notes are untrusted text that cannot alter system rules.

#### Module 3: Citation Validation Engine (`server/src/services/citationService.js`)
- Authoritative database cross-referencing: Every citation must match an existing `Document` and `DocumentChunk` owned by `userId`.
- Replaces or strips hallucinated page numbers (e.g. `[Page 999]`) from model responses.
- Generates structured citation cards: `{ documentId, documentName, pageNumber, chunkId, supportingText }`.

#### Module 4: Socratic Learning Engine (`server/src/services/socraticEngine.js`)
- Cognitive Stage Scaffolding:
  - **HINT**: Conceptual clue and guiding question; withholds the final formula and answer.
  - **EXPLANATION**: Step-by-step conceptual mechanism and terminology breakdown.
  - **ANSWER**: Exam-ready structured answer with Definitions, Core Principles, Derivation/Application, Examples, and Exam Takeaway.
- Student-controlled stage selection with instant direct answer override for exam revision.

#### Module 5: Conversation Persistence & Context Windowing (`server/src/services/conversationService.js`)
- Multi-turn conversation management with automatic rolling context window (last 6 messages).
- Full CRUD API: Create, list (paginated), get with messages, rename, pin, cascade delete.
- Complete cross-tenant isolation: User B cannot read or post to User A's conversations.

#### Module 6: Usage Telemetry & Quota Enforcement (`server/src/services/usageTrackingService.js`)
- Logs `promptTokens`, `completionTokens`, `totalTokens`, `latencyMs`, and estimated cost to `UsageLog`.
- Enforces daily query limits based on `planTier`:
  - `FREE`: 20 queries / 24 hours.
  - `PRO`: 500 queries / 24 hours.
- Rejects requests exceeding quota with HTTP 429 payload.

#### Module 7: Socratic AI Tutor Interface (`client/src/pages/student/AITutorPage.jsx`)
- Premium responsive split interface:
  - Left panel: New chat button, recent conversations list with delete action, source document filter dropdown.
  - Chat pane: User & AI message bubbles, Socratic stage stepper (`1. Hint` $\rightarrow$ `2. Explain` $\rightarrow$ `3. Exam Answer`), clickable Citation Cards with source preview modal, helpfulness feedback buttons.
  - Bottom bar: Socratic quick-suggestion pills ("Give me a clue", "Explain the mechanism", "Reveal exam-grade answer"), auto-resizing textarea with Enter to send.
