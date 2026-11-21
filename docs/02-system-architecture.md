# DOUBTSETU — System Architecture Specification

**Document Reference:** `DOC-ARCH-002`  
**Version:** 1.0.0  
**Pattern:** Modular Monolith (Event-Driven Asynchronous Processing)  
**Primary Stack:** React (Vite) + Express.js + MongoDB Atlas + Redis/BullMQ + Google Gemini API

---

## 1. Architectural Philosophy & Strategy

DoubtSetu is intentionally engineered as an **Event-Driven Modular Monolith**. 

Microservices introduce distributed tracing friction, multi-repo synchronization overhead, and network serialization penalties that are unjustified for an early-to-growth stage product. Instead, DoubtSetu enforces strict domain boundaries inside a unified Node.js codebase, isolating heavy compute tasks (OCR, PDF parsing, embedding generation, batch decay calculations) into asynchronous **BullMQ background workers** communicating over Redis.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          DOUBTSETU CLIENT LAYER                             │
│       React 18 (Vite) + Tailwind CSS + Framer Motion + Zustand Client       │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ HTTPS / WSS / SSE
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       EXPRESS.JS API GATEWAY LAYER                          │
│     Security (Helmet/CORS) │ Rate Limiting │ JWT Auth │ Request Validation  │
└───────────────────┬─────────────────────────────────────┬───────────────────┘
                    │ Sync In-Process Calls               │ Job Dispatch
                    ▼                                     ▼
┌──────────────────────────────────────┐  ┌───────────────────────────────────┐
│         BUSINESS SERVICES            │  │          REDIS & BULLMQ           │
│  - User & Profile Service            │  │  Queues:                          │
│  - Document Management Service       │  │  - pdf-processing-queue           │
│  - Syllabus & Curriculum Service     │  │  - embedding-generation-queue     │
│  - Socratic AI Orchestration         │  │  - spaced-repetition-decay-queue  │
│  - Quiz & Active Recall Service      │  │  - notification-email-queue       │
│  - Memory Heatmap & Mastery Service  │  └─────────────────┬─────────────────┘
│  - Razorpay Billing & Plan Service   │                    │ Consumes
│  - Audit & Observability Service     │                    ▼
└───────────────────┬──────────────────┘  ┌───────────────────────────────────┐
                    │ Reads / Writes      │      DEDICATED WORKER PROCESS     │
                    ▼                     │  - PDF Page Extractor & OCR       │
┌──────────────────────────────────────┐  │  - Gemini Embedding Client        │
│          DATA STORAGE LAYER          │  │  - Daily Mastery Decay Calculator │
│  - MongoDB Atlas (Documents/JSON)    │  └─────────────────┬─────────────────┘
│  - Atlas Vector Search (Embeddings)  │                    │
└───────────────────┬──────────────────┘                    │
                    │ External API                          │ External API
                    ▼                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         EXTERNAL CLOUD PROVIDERS                            │
│  - Google Gemini API (gemini-2.5-flash / gemini-embedding-001 [MRL 768d])   │
│  - Cloud Storage (AWS S3 / Cloudflare R2 / GCS) via Pre-signed URLs         │
│  - Razorpay Payment Gateway (Orders, Webhooks, Verification)                │
│  - Resend / SendGrid (Transactional Notification Emails)                     │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. High-Level Architecture Diagram (Diagram A)

```mermaid
flowchart TB
    subgraph Client["Frontend Client (React + Vite + Zustand)"]
        UI[User Interface & Dark Theme UI]
        ZState[Zustand State Store]
        SSEClient[EventSource / SSE Client]
    end

    subgraph Gateway["Express.js API Gateway"]
        SecurityMW[Helmet / CORS / Sanitizer]
        RateLimiter[Redis-Backed Rate Limiter]
        AuthMW[JWT & Cookie Authentication]
        Validator[Joi / Zod Request Validator]
    end

    subgraph CoreServices["Domain Business Services"]
        UserSvc[User & Auth Service]
        DocSvc[Document & Syllabus Service]
        AISvc[AI & Socratic RAG Orchestrator]
        QuizSvc[Quiz & Recall Service]
        MasterySvc[Mastery & Spaced Repetition]
        BillSvc[Razorpay Billing Service]
        AdminSvc[Audit & Admin Service]
    end

    subgraph AsyncInfra["Asynchronous Job Infrastructure"]
        Redis[(Redis Cluster / Upstash)]
        DocQueue[[BullMQ: Document Processing]]
        EmbedQueue[[BullMQ: Embedding Vectorization]]
        CronQueue[[BullMQ: Midnight Memory Decay]]
        Worker[Dedicated Node.js Worker Process]
    end

    subgraph Persistence["Storage & Data Layer"]
        MongoDB[(MongoDB Atlas DB)]
        AtlasVector[(MongoDB Atlas Vector Search)]
        ObjectStorage[(Cloud Object Storage: S3 / R2)]
    end

    subgraph External["External Cloud Integrations"]
        GeminiGen[Google Gemini 2.5 Flash / Pro]
        GeminiEmbed[Google gemini-embedding-001 - MRL 768d]
        RazorpayGW[Razorpay Payments]
        EmailGW[Transactional Email Service]
    end

    %% Client Interactions
    UI <--> ZState
    UI -->|HTTPS REST| SecurityMW
    SSEClient <-->|SSE Stream| AISvc
    UI -->|Direct Upload via Pre-signed URL| ObjectStorage

    %% Gateway Routing
    SecurityMW --> RateLimiter --> AuthMW --> Validator
    Validator --> UserSvc
    Validator --> DocSvc
    Validator --> AISvc
    Validator --> QuizSvc
    Validator --> MasterySvc
    Validator --> BillSvc
    Validator --> AdminSvc

    %% Service to Storage & Queue
    UserSvc --> MongoDB
    DocSvc --> MongoDB
    DocSvc -->|Enqueue PDF Task| DocQueue
    DocQueue --> Redis
    EmbedQueue --> Redis
    CronQueue --> Redis
    Redis --> Worker

    %% Worker Execution
    Worker -->|Fetch Raw PDF| ObjectStorage
    Worker -->|Text Extraction & OCR| Worker
    Worker -->|Batch Embeddings| GeminiEmbed
    Worker -->|Store Chunks & 768d Vectors| MongoDB
    Worker -->|Index Vectors| AtlasVector
    Worker -->|Update Status| MongoDB

    %% AI Query Execution
    AISvc -->|Generate Query Vector| GeminiEmbed
    AISvc -->|knnBeta Similarity Search| AtlasVector
    AISvc -->|Context + Socratic Prompt| GeminiGen
    GeminiGen -->|Streamed Tokens| AISvc

    %% Billing & Quiz
    QuizSvc --> MongoDB
    QuizSvc --> MasterySvc
    MasterySvc --> MongoDB
    BillSvc --> RazorpayGW
    BillSvc --> MongoDB
```

---

## 3. Authentication & Token Lifecycle (Diagram B)

DoubtSetu enforces an enterprise **Sliding Refresh Token Pattern with Cryptographic Fingerprinting**:
* **Access Token**: Short-lived (15 minutes), stateless JWT containing `userId`, `role`, and `planTier`.
* **Refresh Token**: Long-lived (7 days), cryptographically random 64-character token stored in an **HttpOnly, Secure, SameSite=Strict** cookie, with its SHA-256 hash persisted in the `refreshTokens` MongoDB collection along with client user-agent and IP metadata.
* **Token Rotation**: Every refresh request consumes the existing refresh token, revokes it, and issues a newly generated token pair. If a revoked token is re-submitted (indicating token theft), the entire family of refresh tokens for that user is immediately invalidated.

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student Browser
    participant API as Express API (/api/auth)
    participant Redis as Redis Cache
    participant DB as MongoDB (users & refreshTokens)

    Note over Student,API: Authentication & Login
    Student->>API: POST /api/auth/login { email, password }
    API->>DB: Query user by email
    DB-->>API: User record (passwordHash, salt)
    API->>API: Verify bcrypt.compare(password, passwordHash)
    API->>API: Generate Access Token (JWT, 15m) & Refresh Token (Crypto Random, 7d)
    API->>DB: Store hashed Refresh Token with UserAgent & IP
    API-->>Student: 200 OK + JSON { user, accessToken } + Set-Cookie: refreshToken (HttpOnly, Secure, SameSite=Strict)

    Note over Student,API: Authenticated API Access
    Student->>API: GET /api/documents (Headers: Authorization Bearer accessToken)
    API->>API: Verify JWT signature & expiration
    API->>API: Check user status & role
    API-->>Student: 200 OK (Protected Data)

    Note over Student,API: Token Refresh Lifecycle
    Student->>API: POST /api/auth/refresh (Cookie: refreshToken)
    API->>DB: Find active refreshToken by SHA-256 hash
    alt Token Revoked / Reused (Potential Breach)
        API->>DB: Invalidate ALL active refresh tokens for this userId
        API-->>Student: 401 Unauthorized (Security Alert: Please log in again)
    else Token Valid & Active
        API->>DB: Mark old refreshToken as replaced
        API->>API: Issue new Access Token (15m) & new Refresh Token (7d)
        API->>DB: Save new hashed Refresh Token
        API-->>Student: 200 OK + JSON { accessToken } + Set-Cookie: new refreshToken
    end

    Note over Student,API: Logout Flow
    Student->>API: POST /api/auth/logout (Cookie: refreshToken)
    API->>DB: Delete/Revoke refreshToken record
    API-->>Student: 200 OK + Clear-Cookie: refreshToken
```

---

## 4. PDF Ingestion & Document Intelligence Pipeline (Diagram C)

```mermaid
flowchart TD
    A[Student Selects PDF File in Frontend] --> B[POST /api/documents/upload-intent]
    B --> C{Validate File Metadata<br/>Size <= 15MB Free / 50MB Pro, MIME: application/pdf}
    C -->|Invalid| D[Return 400 Bad Request]
    C -->|Valid| E[Create Pending Document Record in MongoDB]
    E --> F[Generate Pre-signed S3/R2 PUT URL]
    F --> G[Return Pre-signed URL + documentId to Client]
    G --> H[Client PUTs File Directly to Object Storage]
    H --> I[POST /api/documents/confirm-upload]
    I --> J[Enqueue BullMQ Job in 'pdf-processing-queue']
    
    subgraph BackgroundWorker["Asynchronous BullMQ Worker"]
        J --> K[Worker Picks Up Job: Status = PROCESSING]
        K --> L[Download PDF Stream from Object Storage]
        L --> M[Phase 1: Native Text Extraction via pdf-parse]
        M --> N{Average Characters<br/>Per Page > 100?}
        N -->|Scanned / Image PDF| O[Phase 2: OCR Fallback via Tesseract / Cloud Vision]
        N -->|Digital Native PDF| P[Preserve Extracted Text & Layout Coordinates]
        O --> P
        P --> Q[Phase 3: Hierarchical Syllabus Parser<br/>Gemini 2.5 Pro / Flash Structured JSON Extraction]
        Q --> R[Extract Subjects, Units, Chapters, Topics]
        R --> S[Save Extracted Syllabus to Database for Human Review]
        S --> T[Phase 4: Semantic Chunking Engine<br/>Target: 600 tokens, 100 overlap, Boundary Respecting]
        T --> U[Phase 5: Batch Embedding Generation<br/>Google gemini-embedding-001 MRL 768d]
        U --> V[Store Chunks with 768d Embeddings in documentChunks Collection]
        V --> W[Update Document Status = COMPLETED]
        W --> X[Publish Real-Time Completion via WebSocket/Redis PubSub]
    end
    
    X --> Y[Student Receives Ingestion Complete Notification]
    Y --> Z[Review & Refine Syllabus in Syllabus Explorer]
```

---

## 5. RAG Question-Answering Pipeline (Diagram D)

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student
    participant Client as React Client (SSE Stream)
    participant API as Express API (/api/ai/ask)
    participant Redis as Redis (Rate Limit & Cache)
    participant Embed as Google gemini-embedding-001 (MRL 768d)
    participant Atlas as MongoDB Atlas Vector Search
    participant Gemini as Google Gemini 2.5 Flash

    Student->>Client: Enters question + selects Subject / Topic
    Client->>API: POST /api/ai/ask { query, subjectId, topicId, socraticStage }
    API->>Redis: Check daily AI quota & rate limits (e.g., 15 req/min)
    alt Rate Limit Exceeded
        API-->>Client: 429 Too Many Requests (Retry-After header)
    end
    API->>API: Sanitize input (Regex filter for prompt injections / system overrides)
    API->>Embed: POST embeddings API (text = query)
    Embed-->>API: 768-dimensional dense vector array
    
    API->>Atlas: $vectorSearch (queryVector, path: 'embedding', filter: { userId, subjectId })
    Atlas-->>API: Return Top-5 relevant DocumentChunks (with score, text, pageNumber)
    
    API->>API: Evaluate Cosine Relevance Score against threshold (0.72)
    alt Max Score < 0.72 (Out of Syllabus / Unindexed Content)
        API-->>Client: Return Abstention Notice ("Concept not in uploaded materials...")
    else Grounded Context Available
        API->>API: Construct System Prompt + Pedagogical Rules + Retrieved Chunks
        API->>Client: Send HTTP 200 with Transfer-Encoding: chunked (SSE stream open)
        API->>Gemini: StreamGenerateContent (SystemPrompt + UserQuery + GroundedContext)
        
        loop Stream Token Chunks
            Gemini-->>API: Token chunk (with inline [Page X] citations)
            API->>Client: SSE Event: data: { token: "..." }
        end
        
        API->>API: Persist interaction in conversations & messages collections
        API->>Client: SSE Event: data: { done: true, citations: [pages], messageId: "..." }
    end
```

---

## 6. Socratic Tutoring State Machine (Diagram E)

```mermaid
stateDiagram-v2
    [*] --> NewDoubt: Student submits problem or concept query

    state NewDoubt {
        [*] --> AssessDifficulty
        AssessDifficulty --> CheckContext: Match against retrieved chunks
    }

    NewDoubt --> Stage1_Hint: Default Entry (Socratic Directive)
    
    state Stage1_Hint {
        [*] --> GenerateConceptualClue
        GenerateConceptualClue --> ProvideDiagnosticQuestion: "What is the primary governing formula?"
        ProvideDiagnosticQuestion --> StudentAttempt: Student submits intermediate thought
    }

    Stage1_Hint --> Stage1_Hint: Student provides incorrect clue / requests another hint
    Stage1_Hint --> Stage2_Explanation: Student requests explanation OR failed 2 hint attempts
    Stage1_Hint --> Stage3_Answer: Student requests full verification

    state Stage2_Explanation {
        [*] --> BreakdownConcept
        BreakdownConcept --> AnalogizeAndCite: Include analogies & [Page X] references
        AnalogizeAndCite --> StepByStepDerivation: Guide through logical progression
    }

    Stage2_Explanation --> Stage3_Answer: Student asks for exam-grade final model answer
    
    state Stage3_Answer {
        [*] --> SynthesizeModelAnswer
        SynthesizeModelAnswer --> AttachMarkingRubric: Breakdown marks per step
        AttachMarkingRubric --> HighlightCommonPitfalls: Warn against exam traps
    }

    Stage3_Answer --> TriggerRecall: Auto-generate practice recall prompt
    Stage1_Hint --> TriggerRecall: If solved correctly on Hint
    Stage2_Explanation --> TriggerRecall: If understood on Explanation

    state TriggerRecall {
        [*] --> ScheduleMicroQuiz: Link to Active Recall Engine
        ScheduleMicroQuiz --> UpdateMasteryMetrics: Increment session engagement
    }

    TriggerRecall --> [*]: Session Logged & Heatmap Updated
```

---

## 7. Quiz & Mastery Calculation Workflow (Diagram F)

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student
    participant React as React Quiz Interface
    participant API as Express API (/api/quizzes)
    participant Gemini as Gemini AI (Quiz Generator)
    participant DB as MongoDB (quizSets, quizAttempts, topicMastery)
    participant Engine as Spaced-Repetition Engine

    Student->>React: Clicks "Practice Active Recall" on Topic
    React->>API: POST /api/quizzes/generate { topicId, count: 5, type: "MCQ" }
    API->>DB: Fetch top relevant DocumentChunks for topicId
    API->>Gemini: Generate 5 MCQs via structured JSON schema (withhold correct answers from client)
    Gemini-->>API: JSON: questions, options, correctIndex, rationale, difficulty
    API->>DB: Save quizSet document (with answers & rationales)
    API-->>React: Return sanitized quizSet (WITHOUT correctIndex or rationales)

    Note over Student,React: Student takes the quiz under timer
    Student->>React: Submits selected options [0, 3, 1, 2, 0] + elapsed time (142s)
    React->>API: POST /api/quizzes/:id/submit { answers: [...], durationSeconds: 142 }
    
    API->>DB: Fetch original quizSet with correct answers
    API->>API: Server-side evaluation:
    API->>API: Compute rawScore, accuracy (e.g. 4/5 = 80%), speedIndex
    API->>DB: Save quizAttempt record
    
    API->>Engine: recalculateTopicMastery(userId, topicId, attemptData)
    Engine->>DB: Fetch existing topicMastery & historical attempts
    Engine->>Engine: Calculate new masteryScore (0–100) using Bayesian updating & latency decay
    Engine->>Engine: Compute nextRevisionDate using modified SM-2 algorithm
    Engine->>DB: Update topicMastery { masteryScore, status, nextRevisionDate, attemptsCount }
    
    API-->>React: 200 OK + Evaluation Summary (Correct answers, rationales, mastery delta +8%, new status: "Good")
```

---

## 8. Subscription Payment Lifecycle (Diagram G)

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student
    participant React as React Billing Page
    participant API as Express API (/api/payments)
    participant Razorpay as Razorpay API Gateway
    participant DB as MongoDB (subscriptions, payments, users)

    Student->>React: Selects "Pro Plan - Annual (₹4,499)"
    React->>API: POST /api/payments/create-order { planId: "PRO_ANNUAL" }
    API->>API: Validate plan pricing and calculate taxes (GST)
    API->>Razorpay: orders.create({ amount: 449900, currency: "INR", receipt: "rcpt_..." })
    Razorpay-->>API: Order Object { id: "order_Kz9x8L...", amount: 449900 }
    API->>DB: Create payment record (status: "CREATED", orderId: "order_Kz...")
    API-->>React: Return order details (orderId, amount, currency, razorpayKeyId)

    Student->>Razorpay: Opens Razorpay Checkout Modal & completes payment (UPI/Card)
    Razorpay-->>React: Modal Callback { razorpay_payment_id, razorpay_order_id, razorpay_signature }

    Note over React,API: Client Verification Handshake
    React->>API: POST /api/payments/verify { paymentId, orderId, signature }
    API->>API: Generate HMAC-SHA256 signature using RAZORPAY_KEY_SECRET
    alt Signature Matches
        API->>DB: Update payment status = "SUCCESS"
        API->>DB: Upsert subscription (userId, plan: "PRO", validUntil: Now + 365 days)
        API->>DB: Update user.planTier = "PRO"
        API-->>React: 200 OK { verified: true, planTier: "PRO" }
    else Signature Tampered / Invalid
        API->>DB: Log security warning in auditLogs
        API-->>React: 400 Bad Request { verified: false, error: "Invalid Signature" }
    end

    Note over Razorpay,API: Asynchronous Webhook Reconciliation (Source of Truth)
    Razorpay->>API: POST /api/payments/webhook (Event: order.paid / payment.captured)
    API->>API: Verify X-Razorpay-Signature header with WEBHOOK_SECRET
    API->>DB: Check idempotency (has orderId already been processed?)
    alt Not Processed Yet
        API->>DB: Set payment status = "CAPTURED"
        API->>DB: Activate/Extend subscription dates
    end
    API-->>Razorpay: 200 OK (Acknowledge receipt)
```
