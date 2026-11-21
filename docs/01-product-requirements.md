# DOUBTSETU — Product Requirements Document (PRD)

**Document Reference:** `DOC-PRD-001`  
**Version:** 1.0.0  
**Status:** Approved for Architecture & Implementation  
**Product Category:** AI-powered EdTech SaaS  
**Tagline:** *Don't Just Find Answers. Understand Them.*

---

## 1. Executive Product Overview

**DoubtSetu** ("Setu" meaning *bridge* in Sanskrit) is an enterprise-grade, curriculum-grounded AI learning and revision platform designed to bridge the cognitive chasm between passive reading and deep conceptual mastery.

Unlike conventional conversational AI chatbots that provide direct, unverified answers—which fosters illusion of competence and academic dishonesty—DoubtSetu functions as an active Socratic mentor. It ingests an institution's, board's, or student's verified syllabus and study materials, parses the hierarchical taxonomy of subjects and topics, and guides students through a guided **Hint → Explanation → Exam-Grade Answer** cognitive pathway. 

Coupled with a continuous **Active Recall Quiz Engine** and a transparent **Spaced-Repetition Memory Heatmap**, DoubtSetu quantifies student knowledge retention, surfaces learning deficits, and generates daily adaptive revision plans to maximize exam performance.

---

## 2. Problem Statement

Modern learners across competitive, higher-education, and secondary curricula encounter four compounding systemic failures:

1. **The Answer-Dependency Paradox**: Standard LLMs (e.g., ChatGPT) immediately hand out complete solutions. Students bypass active recall, creating an *illusion of competence*. When tested under exam conditions without AI assistance, cognitive retrieval fails.
2. **Hallucination & Syllabus Misalignment**: General-purpose LLMs hallucinate syllabus scopes, referencing terminology, formulas, or conventions foreign to the student’s specific exam board (e.g., CBSE, ICSE, JEE, NEET, USMLE, or University syllabi).
3. **Information Overload Without Retention Tracking**: Students possess hundreds of PDF pages of lecture notes, slides, and textbooks, but lack an objective, real-time diagnostic mechanism to know *which specific concepts have decayed from memory* and *what must be revised today*.
4. **Lack of Curriculum Context in Study Tools**: Conventional flashcard software (e.g., Anki) requires arduous manual deck authoring, while traditional EdTech portals offer static recorded video lectures with zero real-time, personalized Socratic feedback.

---

## 3. Target Audience

* **Primary Segment (Tier 1 Competitive & Board Examinees)**: Secondary and higher secondary students (Ages 15–20) preparing for high-stakes national and regional examinations (e.g., JEE, NEET, CBSE Class 10/12, AP Exams, A-Levels, SAT/ACT).
* **Secondary Segment (Undergraduate University Students)**: Engineering, Medical, Law, and Management students grappling with dense academic textbooks, research papers, and semester-based syllabi.
* **Tertiary Segment (Self-Directed Lifelong Learners & Professional Certification Aspirants)**: Candidates preparing for CFA, CPA, AWS, or Civil Services certifications requiring rigorous conceptual retention over 6–12 month preparation cycles.

---

## 4. User Personas

### Persona A: "Aarav" — The Anxious Competitive Exam Aspirant
* **Demographics**: 17 years old, Grade 12 (Science/PCM), preparing for JEE Mains & Advanced.
* **Context**: Enrolled in a physical coaching institute; carries 1,200+ pages of PDF study modules across Physics, Chemistry, and Mathematics.
* **Goals**: Wants to resolve complex numerical doubts at 11 PM without waiting 24 hours for teacher office hours; needs to retain multi-step derivations and organic chemistry reaction mechanisms.
* **Pain Points**: Copying questions into ChatGPT yields university-level calculus or unverified formulas outside his syllabus. He spends hours re-reading chapters he already knows while neglecting decayed concepts.
* **DoubtSetu Fit**: Aarav uploads his coaching modules; DoubtSetu maps questions to his specific chapter syllabus, gives him a 2-sentence Socratic hint to unstick his derivation, and schedules active-recall flashcards 3 days later based on his decay curve.

### Persona B: "Priya" — The Overwhelmed Medical Undergraduate
* **Demographics**: 21 years old, 2nd-year MBBS student.
* **Context**: Vast medical curricula (Pharmacology, Pathology, Microbiology) with thousands of drug classifications, adverse effects, and histopathology descriptions.
* **Goals**: High-yield active recall without spending 4 hours a day manually typing Anki cards.
* **Pain Points**: Standard summaries omit critical clinical contraindications. She experiences severe burnout and panic before university viva examinations.
* **DoubtSetu Fit**: Priya uploads her textbook chapters and university question bank. DoubtSetu extracts clinical topics, generates multiple-choice case vignettes with negative-marking evaluations, and visualizes a color-coded Memory Heatmap pinpointing her weakest drug mechanisms.

### Persona C: "Vikram" — The Enterprise Platform Administrator
* **Demographics**: 34 years old, EdTech Operations Director or Lead Academic Dean.
* **Context**: Responsible for monitoring student engagement, token expenditures, OCR ingestion error rates, and content safety.
* **Goals**: Maintain predictable Gemini API token budgets, audit user queries for academic integrity, ensure zero data leakage across institutional tenants, and monitor subscription conversion.
* **DoubtSetu Fit**: Uses the Admin Control Center to inspect token usage per subject, identify systemic student misconceptions across cohorts, manage payment reconciliations, and review document processing dead-letter queues.

---

## 5. User Pain Points Matrix

| Pain Point | Conventional Method | DoubtSetu Solution |
| :--- | :--- | :--- |
| **Instant Answer Addiction** | Copy-pasting into LLMs; zero active cognitive processing. | Three-tier Socratic Engine enforcing Hint → Conceptual Explanation → Final Answer with student confirmation. |
| **Out-of-Syllabus Hallucinations** | Unbounded LLMs introducing foreign frameworks and unapproved methods. | Strict RAG pipeline grounded in user-uploaded syllabus and notes with page-level citation verification. |
| **Silent Memory Decay** | Cramming before exams; inability to identify forgotten topics until test day. | Algorithmic Spaced-Repetition Memory Heatmap classifying topics into Critical, Weak, Developing, Good, Mastered. |
| **Tedious Quiz Creation** | Manually creating flashcards or paying for static question banks. | Automated, one-click quiz generation (MCQs, Short-Answer, Fill-in-Blanks) directly derived from verified document chunks. |
| **Lack of Revision Discipline** | Chaotic, unstructured daily study choices based on emotional preference. | Daily Adaptive Study Planner prioritizing decayed weak topics linked directly to an exam countdown timer. |

---

## 6. Product Value Proposition & Core Differentiators

### The Value Proposition
> *"DoubtSetu is your personal Socratic tutor that learns your exact syllabus, refuses to let you cheat yourself of learning, tracks your memory decay across every chapter, and guarantees that what you study today is cemented for exam day."*

### Core Differentiators
1. **Curriculum-First RAG Grounding**: Queries are not executed against the open web or unbounded LLM memory; they are strictly filtered against the student's indexed syllabus and textbook chunks with verified page citations.
2. **Socratic Pedagogical State Machine**: The AI defaults to guiding questions and structural clues. A full answer is revealed only when requested, and even then, includes marking-rubric breakdowns.
3. **Mathematical Memory Heatmap**: Topics decay over time based on an enhanced SM-2 algorithm incorporating attempt counts, recall speed, and difficulty weightings.
4. **Zero-Trust Document Isolation**: Multi-tenant database security ensures complete data isolation; no student's uploaded notes, custom questions, or analytics can ever be retrieved or indexed by another student.
5. **Production-Engineered Performance**: Sub-second perceived time-to-first-token using Server-Sent Events (SSE) streaming, background BullMQ document processing, and low-latency MongoDB Atlas Vector Search.

---

## 7. Primary User Journey

```mermaid
flowchart TD
    A([1. Register & Verify Email]) --> B([2. Profile Setup & Exam Date])
    B --> C([3. Upload Syllabus PDF])
    C --> D[4. Ingestion Worker: OCR + Structure Extraction]
    D --> E[5. Review & Edit Extracted Hierarchy]
    E --> F[6. Upload Textbooks / Class Notes]
    F --> G[7. Ask Question in Socratic AI Tutor]
    G --> H{8. Select Learning Depth}
    H -->|Stuck on Step| I[Receive Socratic Hint]
    H -->|Concept Unclear| J[Receive Explanation + Page Citations]
    H -->|Verify Final Form| K[Reveal Exam-Grade Answer]
    I & J & K --> L([9. Practice Active Recall Quiz])
    L --> M[10. Compute Accuracy & Latency Signals]
    M --> N[11. Update Memory Heatmap & Mastery Score]
    N --> O([12. Follow Daily Adaptive Revision Plan])
    O --> G
```

---

## 8. Functional Requirements (FR)

### Module 1: Identity & Access Management (IAM)
* **FR-IAM-01**: Secure registration and authentication via Email/Password with bcrypt salt rounds (12).
* **FR-IAM-02**: Access Token (short-lived, 15 min, in-memory) and Refresh Token (long-lived, 7 days, stored in HttpOnly, SameSite=Strict, Secure cookies with automated rotation).
* **FR-IAM-03**: Role-Based Access Control enforcing `STUDENT` and `ADMIN` permission barriers at middleware and database query boundaries.
* **FR-IAM-04**: Password reset flow utilizing cryptographically secure one-time tokens with 15-minute expiration.

### Module 2: Document Intelligence & Curriculum Parsing
* **FR-DOC-01**: Support PDF uploads up to 15 MB for Free (configurable up to 50 MB for Pro).
* **FR-DOC-02**: Validate file integrity via magic-byte inspection (`application/pdf`) and compute SHA-256 hash to prevent duplicate uploads.
* **FR-DOC-03**: Asynchronous background document parsing pipeline managed via BullMQ:
  - Phase A: Native digital text extraction with page boundary tracking.
  - Phase B: Automatic OCR fallback for low-density/scanned pages.
  - Phase C: Hierarchical syllabus detection parsing into `Subject` → `Unit` → `Topic`.
* **FR-DOC-04**: Interactive Syllabus Explorer allowing students to rename, reorder, merge, or add manual topics before final indexing.
* **FR-DOC-05**: Semantic chunking preserving paragraph coherence (target: 500–800 tokens, 100 token overlap) with exact page metadata stamps.

### Module 3: Vector Embeddings & RAG Retrieval
* **FR-RAG-01**: Generate 768-dimensional dense vector embeddings using Google's verified `gemini-embedding-001` model (via Matryoshka Representation Learning).
* **FR-RAG-02**: Store and index chunk vectors in MongoDB Atlas Vector Search with metadata pre-filtering by `userId`, `subjectId`, and `topicId`.
* **FR-RAG-03**: Semantic similarity retrieval with configurable cosine threshold (default: 0.72) and dynamic MMR (Maximal Marginal Relevance) re-ranking.
* **FR-RAG-04**: Strict Abstention: When retrieved chunk similarity falls below threshold, the AI explicitly abstains (*"This concept is not present in your uploaded materials. Would you like a general explanation or help uploading notes for this chapter?"*).

### Module 4: Socratic AI Tutoring Engine
* **FR-SOC-01**: Three-stage pedagogical progression:
  1. **Hint Mode**: Diagnostic clue without answer revelation.
  2. **Explanation Mode**: Conceptual breakdown with analogies and source page citations.
  3. **Exam Answer Mode**: Formal, structured answer incorporating key terms and marking criteria.
* **FR-SOC-02**: Real-time response streaming via Server-Sent Events (SSE).
* **FR-SOC-03**: Strict grounding enforcement: Every factual assertion must be tagged with `[Page X]` referencing retrieved context.
* **FR-SOC-04**: Conversational memory maintaining the last 4 exchanges + rolling topic summary to balance context awareness with token economics.

### Module 5: Active Recall & Quiz Engine
* **FR-QZ-01**: Dynamic generation of 4 assessment types grounded in uploaded notes:
  - Multiple Choice Questions (MCQs) with plausible distractors and rationales.
  - Short-Answer Concept Prompts evaluated via semantic grading.
  - Rapid-fire Flashcards (Front/Back) for memory drilling.
  - Fill-in-the-Blank keyword completion.
* **FR-QZ-02**: Secure assessment state: Correct answers, distractors rationales, and rubric keys are withheld server-side until student submission.
* **FR-QZ-03**: Negative marking toggle (e.g., +4 / -1 for competitive exam simulation).
* **FR-QZ-04**: Detailed performance analytics capturing time-per-question, accuracy, and confidence ratings.

### Module 6: Memory Heatmap & Spaced Repetition
* **FR-MEM-01**: Maintain a dynamic `masteryScore` (0–100) per topic computed from recall accuracy, latency, difficulty, and time since last revision.
* **FR-MEM-02**: Algorithmic memory decay modeled after modified SuperMemo SM-2 curves, reducing scores over elapsed intervals.
* **FR-MEM-03**: Visual color-coded matrix rendering topics in 5 distinct tiers:
  - `0–30`: Critical (Red)
  - `31–50`: Weak (Orange)
  - `51–70`: Developing (Yellow)
  - `71–85`: Good (Blue)
  - `86–100`: Mastered (Emerald)
* **FR-MEM-04**: Automated daily decay cron updating mastery scores every 24 hours at midnight user-local time.

### Module 7: Adaptive Study Planner
* **FR-PLN-01**: Input target exam dates to calculate dynamic daily and weekly study quotas.
* **FR-PLN-02**: Daily study queues automatically prioritized:
  1. High-priority Critical topics decaying past their retention threshold.
  2. In-progress Developing topics scheduled for spaced revision.
  3. Unstarted topics required for syllabus completion before target exam date.
* **FR-PLN-03**: Daily streak counter with freeze shields for Pro users.

### Module 8: SaaS Subscriptions & Billing
* **FR-BIL-01**: Razorpay integration supporting prepaid monthly and annual Pro Plan passes.
* **FR-BIL-02**: Server-side cryptographic signature verification (`crypto.createHmac('sha256')`) and idempotency handling on webhook processing.
* **FR-BIL-03**: Automated tier enforcement blocking AI queries and file uploads exceeding plan quotas.

### Module 9: Admin Operations & Observability
* **FR-ADM-01**: System-wide dashboard monitoring active users, token consumption (input/output), and storage utilization.
* **FR-ADM-02**: Real-time BullMQ queue health dashboard tracking active, completed, delayed, and failed document processing jobs with manual retry triggers.
* **FR-ADM-03**: Immutable security audit log tracking authentication attempts, role changes, document deletions, and billing events.

---

## 9. Non-Functional Requirements (NFR)

### Performance & Latency
* **NFR-PERF-01**: Perceived AI Response Time (Time-to-First-Token via SSE) < 1,000 ms.
* **NFR-PERF-02**: Document Ingestion Throughput: A 100-page digital PDF parsed, chunked, embedded, and indexed within 45 seconds under normal queue load.
* **NFR-PERF-03**: Vector Search Latency: MongoDB Atlas `$vectorSearch` returning top-5 filtered candidates in < 80 ms for collections up to 500,000 vectors.
* **NFR-PERF-04**: Express API response times (non-AI endpoints) < 150 ms at 95th percentile.

### Security & Privacy
* **NFR-SEC-01**: Zero-Trust Data Isolation: Compound index filters and Mongoose query middleware must enforce `userId` checks on every database read/write.
* **NFR-SEC-02**: Data-at-Rest Encryption: AES-256 for all stored files in S3/R2 and MongoDB Atlas volume encryption.
* **NFR-SEC-03**: Data-in-Transit Encryption: TLS 1.3 enforced across all public endpoints and micro-integrations.
* **NFR-SEC-04**: Sanitized AI I/O: Input regex filters intercepting prompt injections; strict output schemas preventing XSS/markdown script injection.

### Reliability & Availability
* **NFR-REL-01**: Platform availability target of 99.9% uptime excluding scheduled maintenance windows.
* **NFR-REL-02**: Fault-Tolerant Asynchronous Workers: BullMQ jobs configured with exponential backoff (3 retries with jitter) before moving to dead-letter storage.
* **NFR-REL-03**: Graceful Degradation: If OCR fallback fails, digital text extracted in Phase A is preserved, and the user is notified of partially scanned pages.

### Scalability
* **NFR-SCA-01**: Stateless API Gateway architecture horizontally scalable behind a cloud load balancer.
* **NFR-SCA-02**: Connection pooling optimized for MongoDB Atlas (Mongoose pool size 20–50 per instance) and Redis client persistence.

---

## 10. Business Model: Free vs. Pro Feature Matrix

DoubtSetu operates on a **Freemium SaaS Model** structured around usage quotas and pedagogical depth:

| Feature Dimension | Free Tier ("Explorer") | Pro Tier ("Scholar") — ₹499/mo or ₹4,499/yr |
| :--- | :--- | :--- |
| **Document Storage** | Up to 2 documents (Max 15 MB / 50 pages each) | Up to 25 documents (Max 50 MB / 300 pages each) |
| **Syllabus Parsing** | 1 Active Syllabus Hierarchy | Unlimited Active Syllabi |
| **Daily AI Questions** | 15 Socratic interactions / day | Unlimited (fair use: 300 / day) |
| **AI Pedagogical Modes** | Hint & Basic Explanation | Hint, Deep Explanation, & Exam-Grade Marking Rubric |
| **Quiz Generation** | 2 Quiz Sets / week (MCQs only) | Unlimited Quizzes (MCQ, Short Answer, Flashcards, Fill-in-Blanks) |
| **Memory Heatmap** | Weekly snapshot (Manual refresh) | Real-time continuous decay tracking & priority alerts |
| **Adaptive Study Planner**| Basic daily checklist | Full algorithmic exam countdown planner + streak freeze |
| **Document OCR** | Standard Digital PDF extraction only | Advanced Cloud Vision / Gemini OCR for handwritten & scanned notes |
| **Support SLA** | Community support | Priority email & in-app resolution within 12 hours |

---

## 11. MVP vs. Advanced Scope

### Phase 1 MVP Scope (Deliverable Target)
* Complete production architecture, data models, API specifications, and design system.
* Direct email/password authentication with JWT + HttpOnly refresh token rotation.
* Single-document syllabus upload with digital text extraction and interactive review.
* MongoDB Atlas Vector Search retrieval with `gemini-embedding-001` (MRL 768d).
* Socratic Engine streaming (Hint, Explanation, Answer) with verified page grounding.
* MCQ quiz generation with server-side scoring.
* Memory Heatmap with deterministic score calculations and 5-tier color rendering.
* Razorpay prepaid pass checkout with webhook verification.
* Admin panel for user management and queue health monitoring.

### Advanced Scope (Post-MVP Roadmap)
* Multimodal diagram analysis (asking questions about physics diagrams, circuit layouts, and anatomical histology slides).
* Peer-to-peer collaborative study rooms with shared Socratic AI sessions.
* Speech-to-Speech Socratic voice tutor with interactive viva simulation.
* Institutional B2B multi-tenant portal for schools and coaching institutes with teacher grading dashboards.
* Native mobile applications (React Native / iOS & Android) with offline flashcard caching.

---

## 12. Success Metrics (KPIs)

* **North Star Metric**: **Weekly Active Learning Minutes (WALM)** — Time spent actively interacting with Socratic hints, quizzes, and recall flashcards (excluding passive reading).
* **Pedagogical Metric**: **Retention Recovery Rate (%RRR)** — Percentage of topics transitioning from `Critical` (0–30) or `Weak` (31–50) back to `Good` (71–85) after completing recommended revision tasks.
* **Product Health Metric**: **First-Turn Socratic Conversion** — Percentage of sessions where students attempt to solve a problem after receiving a Hint before requesting the Full Answer (>65% target).
* **Technical Quality Metric**: **Citation Grounding Accuracy** — >98% of generated answers containing exact, verifiable page number citations without hallucinated references.
* **Financial Metric**: **Free-to-Paid Conversion Rate** — Target 4.5% conversion of monthly active free users within 21 days of registration.

---

## 13. Product Risks & Mitigation Strategies

| Risk Category | Identified Threat | Mitigation Strategy |
| :--- | :--- | :--- |
| **Pedagogical** | Students demand instant answers and abandon Socratic hints. | Gamified XP rewards for solving problems via hints; UI micro-copy educating users on active recall; allow "Reveal Answer" after 1 hint attempt. |
| **AI Reliability** | Hallucination of exam-board rules or incorrect scientific equations. | Strict context prompt enforcement, temperature 0.2, citation cross-checking, and mandatory abstention triggers when cosine similarity < 0.72. |
| **Financial / Abuse** | Excessive Gemini API token consumption from long textbook uploads. | Hard token budgets per request (max 1,200 output tokens), strict rate limiting (Redis token bucket), and chunk caching. |
| **Regulatory & Security** | Inadvertent cross-tenant data leaks between students. | Architectural isolation enforced at Mongoose schema level (`tenantPlugin` injecting `userId` checks on all operations) and S3 pre-signed private key access. |
| **Payment Failures** | Indian RBI e-Mandate auto-debit friction. | Architecting prepaid fixed-validity access passes (30/365 days) rather than recurring mandates, with automated WhatsApp/Email renewal alerts. |
