# DOUBTSETU — Database Design Specification

**Document Reference:** `DOC-DATA-003`  
**Version:** 1.0.0  
**Database Engine:** MongoDB Atlas (v7.0+)  
**ODM:** Mongoose v8.x (JavaScript)  
**Vector Engine:** MongoDB Atlas Vector Search (Lucene-based Indexing)

---

## 1. Data Isolation & Multi-Tenancy Architecture

DoubtSetu enforces **Logical Row-Level Multi-Tenancy**. In an academic learning environment, cross-user data leakage is a critical vulnerability. To prevent accidental data exposure:

1. **Mandatory Tenant Key**: Every tenant-bound collection possesses an immutable, indexed `userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }`.
2. **Global Mongoose Query Middleware (`tenantPlugin`)**: All Mongoose `find`, `findOne`, `findOneAndUpdate`, `countDocuments`, and `aggregate` queries automatically check for `userId` in `this.getQuery()`. Any query executed without an explicit `userId` (except system-wide background jobs and admin operations explicitly flagged with `{ bypassTenant: true }`) throws a `TenantIsolationViolationException`.
3. **Compound Tenant Indexing**: Indexes lead with `userId` as the prefix key, e.g., `{ userId: 1, subjectId: 1, createdAt: -1 }`, guaranteeing rapid query execution isolated to a single partition.

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    users ||--o{ refreshTokens : "owns"
    users ||--o{ documents : "uploads"
    users ||--o{ subjects : "organizes"
    users ||--o{ conversations : "initiates"
    users ||--o{ quizAttempts : "submits"
    users ||--o{ topicMastery : "achieves"
    users ||--o{ studySessions : "logs"
    users ||--o{ studyPlans : "follows"
    users ||--o{ subscriptions : "holds"
    users ||--o{ payments : "makes"
    users ||--o{ notifications : "receives"
    users ||--o{ auditLogs : "triggers"

    subjects ||--o{ topics : "contains"
    subjects ||--o{ documents : "associated with"
    topics ||--o{ documentChunks : "mapped to"
    topics ||--o{ topicMastery : "tracks"
    topics ||--o{ quizSets : "generates"
    topics ||--o{ revisionSchedules : "schedules"

    documents ||--o{ documentChunks : "split into"
    conversations ||--o{ messages : "contains"
    quizSets ||--o{ quizAttempts : "attempted in"
    subscriptions ||--o{ payments : "funded by"
```

---

## 3. Vector Storage & Atlas Vector Search Specification

Vector embeddings are persisted within the `documentChunks` collection.

* **Embedding Engine**: Google `gemini-embedding-001` (Configured to 768 Dimensions via MRL)
* **Vector Dimensions**: `768` (Configurable via `GEMINI_EMBEDDING_DIMENSIONS`)
* **Similarity Metric**: `cosine`
* **Index Configuration (MongoDB Atlas Search Index definition: `vector_index`)**:
```json
{
  "mappings": {
    "dynamic": false,
    "fields": {
      "embedding": {
        "type": "knnVector",
        "dimensions": 768,
        "similarity": "cosine"
      },
      "userId": {
        "type": "filter"
      },
      "subjectId": {
        "type": "filter"
      },
      "topicId": {
        "type": "filter"
      },
      "isArchived": {
        "type": "filter"
      }
    }
  }
}
```

### Dynamic Retrieval Aggregation Pipeline
```javascript
const pipeline = [
  {
    $vectorSearch: {
      index: "vector_index",
      path: "embedding",
      queryVector: queryEmbeddingArray, // 768 dimensions
      numCandidates: 100,
      limit: 5,
      filter: {
        userId: new mongoose.Types.ObjectId(userId),
        subjectId: new mongoose.Types.ObjectId(subjectId),
        isArchived: false
      }
    }
  },
  {
    $project: {
      _id: 1,
      documentId: 1,
      topicId: 1,
      pageNumber: 1,
      chunkIndex: 1,
      text: 1,
      tokenCount: 1,
      score: { $meta: "vectorSearchScore" }
    }
  }
];
```

---

## 4. Complete Collection Specifications (19 Collections)

---

### 1. `users`
* **Purpose**: Primary identity, authentication credentials, academic profile, and subscription tier.
* **Fields**:
  - `_id`: `ObjectId` (Primary Key)
  - `email`: `String`, required, unique, lowercase, trimmed, validated via standard RFC 5322 regex.
  - `passwordHash`: `String`, required (bcrypt 12 salt rounds).
  - `fullName`: `String`, required, trimmed, 2–100 chars.
  - `role`: `String`, enum: `['STUDENT', 'ADMIN']`, default: `'STUDENT'`.
  - `planTier`: `String`, enum: `['FREE', 'PRO']`, default: `'FREE'`.
  - `targetExam`: `String`, optional (e.g. "JEE Advanced", "NEET", "CBSE 12").
  - `targetExamDate`: `Date`, optional.
  - `streakDays`: `Number`, default: 0, min: 0.
  - `lastActiveDate`: `Date`, default: `Date.now`.
  - `isVerified`: `Boolean`, default: false.
  - `verificationTokenHash`: `String`, optional.
  - `passwordResetTokenHash`: `String`, optional.
  - `passwordResetExpires`: `Date`, optional.
  - `createdAt`: `Date`, default: `Date.now`.
  - `updatedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ email: 1 }` (unique), `{ role: 1 }`, `{ targetExamDate: 1 }`.
* **Ownership**: Self (Student), All (Admin).
* **Example Document**:
```json
{
  "_id": "664fa8120b41c3001a1e0001",
  "email": "aarav.patel@example.com",
  "passwordHash": "$2b$12$e8xL48s6WwR63P9x4uGgPe0...",
  "fullName": "Aarav Patel",
  "role": "STUDENT",
  "planTier": "PRO",
  "targetExam": "JEE Advanced 2027",
  "targetExamDate": "2027-05-20T00:00:00.000Z",
  "streakDays": 14,
  "lastActiveDate": "2026-11-21T21:40:00.000Z",
  "isVerified": true,
  "createdAt": "2026-10-01T10:00:00.000Z",
  "updatedAt": "2026-11-21T21:40:00.000Z"
}
```

---

### 2. `refreshTokens`
* **Purpose**: Stateful refresh token tracking with cryptographically random tokens, automated rotation, and family-based breach revocation.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `tokenHash`: `String`, required, SHA-256 hash of token string.
  - `deviceInfo`: `String`, optional (User-Agent string).
  - `ipAddress`: `String`, optional.
  - `isRevoked`: `Boolean`, default: false.
  - `replacedByTokenHash`: `String`, optional.
  - `expiresAt`: `Date`, required.
  - `createdAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ tokenHash: 1 }` (unique), `{ userId: 1 }`, `{ expiresAt: 1 }` (TTL index).
* **Ownership**: Self.

---

### 3. `documents`
* **Purpose**: Uploaded PDF files, processing status, syllabus flags, and object storage locations.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `subjectId`: `ObjectId`, ref: `'Subject'`, optional.
  - `title`: `String`, required, trimmed, 2–200 chars.
  - `originalFileName`: `String`, required.
  - `fileSize`: `Number`, required (bytes).
  - `mimeType`: `String`, default: `'application/pdf'`.
  - `fileSha256`: `String`, required.
  - `storageKey`: `String`, required (S3/R2 path).
  - `totalPages`: `Number`, default: 0.
  - `documentType`: `String`, enum: `['SYLLABUS', 'STUDY_MATERIAL', 'QUESTION_BANK', 'OTHER']`, default: `'STUDY_MATERIAL'`.
  - `processingStatus`: `String`, enum: `['PENDING_UPLOAD', 'UPLOADED', 'PROCESSING', 'COMPLETED', 'FAILED']`, default: `'PENDING_UPLOAD'`.
  - `processingError`: `String`, optional.
  - `isScanned`: `Boolean`, default: false.
  - `ocrEngineUsed`: `String`, enum: `['NONE', 'TESSERACT', 'GEMINI_VISION']`, default: `'NONE'`.
  - `isArchived`: `Boolean`, default: false.
  - `createdAt`: `Date`, default: `Date.now`.
  - `updatedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, fileSha256: 1 }`, `{ userId: 1, processingStatus: 1 }`, `{ subjectId: 1 }`.
* **Ownership**: Self (Student), All (Admin).

---

### 4. `subjects`
* **Purpose**: Academic disciplines mapped to a student's curriculum (e.g., Physics, Organic Chemistry, Anatomy).
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `name`: `String`, required, trimmed, 2–100 chars.
  - `code`: `String`, optional (e.g., "PHY-101").
  - `icon`: `String`, default: `'BookOpen'`.
  - `color`: `String`, default: `'#6366F1'`.
  - `totalTopics`: `Number`, default: 0.
  - `masteredTopics`: `Number`, default: 0.
  - `isArchived`: `Boolean`, default: false.
  - `createdAt`: `Date`, default: `Date.now`.
  - `updatedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, name: 1 }` (unique compound), `{ userId: 1, isArchived: 1 }`.
* **Ownership**: Self.

---

### 5. `topics`
* **Purpose**: Hierarchical concept nodes under a subject (Unit → Chapter → Topic) with syllabus metadata.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `subjectId`: `ObjectId`, ref: `'Subject'`, required.
  - `title`: `String`, required, trimmed, 2–200 chars.
  - `unitName`: `String`, optional (e.g., "Unit 3: Electromagnetism").
  - `chapterName`: `String`, optional (e.g., "Magnetic Effects of Current").
  - `sequenceOrder`: `Number`, default: 0.
  - `difficultyLevel`: `String`, enum: `['EASY', 'MEDIUM', 'HARD']`, default: `'MEDIUM'`.
  - `isCoreSyllabus`: `Boolean`, default: true.
  - `createdAt`: `Date`, default: `Date.now`.
  - `updatedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, subjectId: 1, sequenceOrder: 1 }`, `{ subjectId: 1 }`.
* **Ownership**: Self.

---

### 6. `documentChunks`
* **Purpose**: Granular, semantically coherent text slices with page numbers and 768-dimensional embeddings.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `documentId`: `ObjectId`, ref: `'Document'`, required.
  - `subjectId`: `ObjectId`, ref: `'Subject'`, optional.
  - `topicId`: `ObjectId`, ref: `'Topic'`, optional.
  - `pageNumber`: `Number`, required, min: 1.
  - `chunkIndex`: `Number`, required, min: 0.
  - `text`: `String`, required, minlength: 20, maxlength: 4000.
  - `tokenCount`: `Number`, required.
  - `embedding`: `[Number]`, required (Array of exactly 768 floats).
  - `isArchived`: `Boolean`, default: false.
  - `createdAt`: `Date`, default: `Date.now`.
* **Indexes**: Atlas Vector Search Index on `embedding`; `{ userId: 1, documentId: 1 }`, `{ topicId: 1 }`.
* **Ownership**: Self.

---

### 7. `conversations`
* **Purpose**: Contextual Socratic sessions linked to a subject/topic.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `subjectId`: `ObjectId`, ref: `'Subject'`, required.
  - `topicId`: `ObjectId`, ref: `'Topic'`, optional.
  - `title`: `String`, default: `'New Doubt Session'`.
  - `currentStage`: `String`, enum: `['HINT', 'EXPLANATION', 'ANSWER', 'RESOLVED']`, default: `'HINT'`.
  - `totalMessages`: `Number`, default: 0.
  - `isPinned`: `Boolean`, default: false.
  - `createdAt`: `Date`, default: `Date.now`.
  - `updatedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, updatedAt: -1 }`, `{ subjectId: 1 }`.
* **Ownership**: Self.

---

### 8. `messages`
* **Purpose**: Individual query-response exchanges within a conversation.
* **Fields**:
  - `_id`: `ObjectId`
  - `conversationId`: `ObjectId`, ref: `'Conversation'`, required.
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `sender`: `String`, enum: `['USER', 'AI', 'SYSTEM']`, required.
  - `stage`: `String`, enum: `['HINT', 'EXPLANATION', 'ANSWER', 'GENERAL']`, default: `'HINT'`.
  - `content`: `String`, required.
  - `citations`: `[{ documentId: ObjectId, title: String, pageNumber: Number, snippet: String }]`, default: [].
  - `promptTokens`: `Number`, default: 0.
  - `completionTokens`: `Number`, default: 0.
  - `userFeedback`: `String`, enum: `['HELPFUL', 'UNHELPFUL', 'TOO_EASY', 'TOO_HARD', 'NONE']`, default: `'NONE'`.
  - `createdAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ conversationId: 1, createdAt: 1 }`, `{ userId: 1, createdAt: -1 }`.
* **Ownership**: Self.

---

### 9. `quizSets`
* **Purpose**: Collections of questions generated from document chunks for active recall.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `subjectId`: `ObjectId`, ref: `'Subject'`, required.
  - `topicId`: `ObjectId`, ref: `'Topic'`, required.
  - `title`: `String`, required.
  - `quizType`: `String`, enum: `['MCQ', 'SHORT_ANSWER', 'FLASHCARD', 'FILL_BLANK', 'MIXED']`, default: `'MCQ'`.
  - `difficulty`: `String`, enum: `['EASY', 'MEDIUM', 'HARD']`, default: `'MEDIUM'`.
  - `questions`: `[{ questionId: String, prompt: String, options: [String], correctIndex: Number, correctText: String, explanation: String, sourcePage: Number }]`, required.
  - `createdAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, topicId: 1 }`, `{ subjectId: 1 }`.
* **Ownership**: Self.

---

### 10. `quizAttempts`
* **Purpose**: Student submission records, evaluating accuracy, speed, and question-level responses.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `quizSetId`: `ObjectId`, ref: `'QuizSet'`, required.
  - `topicId`: `ObjectId`, ref: `'Topic'`, required.
  - `responses`: `[{ questionId: String, selectedOption: Number, textAnswer: String, isCorrect: Boolean, timeSpentSeconds: Number }]`, required.
  - `totalQuestions`: `Number`, required.
  - `correctCount`: `Number`, required.
  - `accuracyPercentage`: `Number`, required (0–100).
  - `durationSeconds`: `Number`, required.
  - `scoreDelta`: `Number`, default: 0.
  - `completedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, topicId: 1, completedAt: -1 }`, `{ quizSetId: 1 }`.
* **Ownership**: Self.

---

### 11. `topicMastery`
* **Purpose**: Algorithmic mastery score, SM-2 decay parameters, heatmap tier, and next revision date.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `topicId`: `ObjectId`, ref: `'Topic'`, required.
  - `subjectId`: `ObjectId`, ref: `'Subject'`, required.
  - `masteryScore`: `Number`, default: 0, min: 0, max: 100.
  - `status`: `String`, enum: `['CRITICAL', 'WEAK', 'DEVELOPING', 'GOOD', 'MASTERED']`, default: `'CRITICAL'`.
  - `totalAttempts`: `Number`, default: 0.
  - `successfulRecalls`: `Number`, default: 0.
  - `easinessFactor`: `Number`, default: 2.5, min: 1.3.
  - `repetitionIntervalDays`: `Number`, default: 1.
  - `lastRevisedAt`: `Date`, optional.
  - `nextRevisionDate`: `Date`, default: `Date.now`.
  - `createdAt`: `Date`, default: `Date.now`.
  - `updatedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, topicId: 1 }` (unique), `{ userId: 1, status: 1 }`, `{ userId: 1, nextRevisionDate: 1 }`.
* **Ownership**: Self.

---

### 12. `studySessions`
* **Purpose**: Time-tracking and productivity telemetry across study blocks.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `subjectId`: `ObjectId`, ref: `'Subject'`, optional.
  - `topicId`: `ObjectId`, ref: `'Topic'`, optional.
  - `sessionType`: `String`, enum: `['SOCRATIC_CHAT', 'QUIZ_ATTEMPT', 'FLASHCARD_DRILL', 'SYLLABUS_REVIEW']`, required.
  - `durationMinutes`: `Number`, required, min: 1.
  - `questionsEngaged`: `Number`, default: 0.
  - `startedAt`: `Date`, required.
  - `endedAt`: `Date`, required.
* **Indexes**: `{ userId: 1, startedAt: -1 }`.
* **Ownership**: Self.

---

### 13. `studyPlans`
* **Purpose**: Adaptive daily and weekly revision agendas calibrated against target exam dates.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `planDate`: `Date`, required (normalized to midnight UTC).
  - `dailyGoalMinutes`: `Number`, default: 120.
  - `targetTopics`: `[{ topicId: ObjectId, subjectId: ObjectId, priority: String, estimatedMinutes: Number, isCompleted: Boolean }]`, default: [].
  - `completionRate`: `Number`, default: 0.
  - `isStreakMaintained`: `Boolean`, default: false.
  - `createdAt`: `Date`, default: `Date.now`.
  - `updatedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, planDate: 1 }` (unique).
* **Ownership**: Self.

---

### 14. `revisionSchedules`
* **Purpose**: Granular calendar events for spaced repetition triggers.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `topicId`: `ObjectId`, ref: `'Topic'`, required.
  - `subjectId`: `ObjectId`, ref: `'Subject'`, required.
  - `scheduledFor`: `Date`, required.
  - `priorityRank`: `Number`, default: 1.
  - `status`: `String`, enum: `['PENDING', 'COMPLETED', 'SKIPPED', 'OVERDUE']`, default: `'PENDING'`.
  - `createdAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, scheduledFor: 1, status: 1 }`.
* **Ownership**: Self.

---

### 15. `subscriptions`
* **Purpose**: Active entitlement records, validity dates, and plan tiers.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `planId`: `String`, enum: `['FREE_TIER', 'PRO_MONTHLY', 'PRO_ANNUAL']`, required.
  - `status`: `String`, enum: `['ACTIVE', 'EXPIRED', 'CANCELLED', 'PAST_DUE']`, default: `'ACTIVE'`.
  - `startedAt`: `Date`, default: `Date.now`.
  - `validUntil`: `Date`, required.
  - `autoRenew`: `Boolean`, default: false.
  - `paymentProvider`: `String`, default: `'RAZORPAY'`.
  - `latestPaymentId`: `ObjectId`, ref: `'Payment'`, optional.
  - `createdAt`: `Date`, default: `Date.now`.
  - `updatedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, status: 1 }`, `{ validUntil: 1 }`.
* **Ownership**: Self (Student), All (Admin).

---

### 16. `payments`
* **Purpose**: Razorpay transactions, order identifiers, and cryptographic signature logs.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `razorpayOrderId`: `String`, required, unique.
  - `razorpayPaymentId`: `String`, optional.
  - `razorpaySignature`: `String`, optional.
  - `amount`: `Number`, required (in INR paise, e.g. 449900).
  - `currency`: `String`, default: `'INR'`.
  - `status`: `String`, enum: `['CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED']`, default: `'CREATED'`.
  - `planId`: `String`, required.
  - `paymentMethod`: `String`, optional (e.g. "UPI", "card", "netbanking").
  - `failureReason`: `String`, optional.
  - `metadata`: `mongoose.Schema.Types.Mixed`, default: {}.
  - `createdAt`: `Date`, default: `Date.now`.
  - `updatedAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ razorpayOrderId: 1 }` (unique), `{ userId: 1, createdAt: -1 }`.
* **Ownership**: Self (Student), All (Admin).

---

### 17. `usageLogs`
* **Purpose**: Telemetry for Gemini API token consumption and document storage quotas.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `action`: `String`, enum: `['ASK_QUESTION', 'GENERATE_QUIZ', 'EMBEDDING', 'OCR_PROCESS']`, required.
  - `modelUsed`: `String`, required (e.g. dynamically resolved from `aiConfig.socraticModelName`, `aiConfig.embeddingModel`).
  - `promptTokens`: `Number`, default: 0.
  - `completionTokens`: `Number`, default: 0.
  - `totalTokens`: `Number`, default: 0.
  - `estimatedCostUSD`: `Number`, default: 0.
  - `latencyMs`: `Number`, default: 0.
  - `timestamp`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, timestamp: -1 }`, `{ action: 1, timestamp: -1 }`.
* **Ownership**: Self (Student), All (Admin).

---

### 18. `notifications`
* **Purpose**: System alerts, revision reminders, streak alerts, and billing receipts.
* **Fields**:
  - `_id`: `ObjectId`
  - `userId`: `ObjectId`, ref: `'User'`, required.
  - `title`: `String`, required.
  - `message`: `String`, required.
  - `type`: `String`, enum: `['REVISION_DUE', 'STREAK_ALERT', 'DOCUMENT_PROCESSED', 'PAYMENT_SUCCESS', 'SYSTEM_UPDATE']`, required.
  - `isRead`: `Boolean`, default: false.
  - `actionLink`: `String`, optional.
  - `createdAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ userId: 1, isRead: 1, createdAt: -1 }`.
* **Ownership**: Self.

---

### 19. `auditLogs`
* **Purpose**: Immutable security, role changes, privilege escalations, and account deletion tracking.
* **Fields**:
  - `_id`: `ObjectId`
  - `actorId`: `ObjectId`, ref: `'User'`, required.
  - `actorRole`: `String`, required.
  - `action`: `String`, required (e.g. "USER_ROLE_PROMOTED", "DOCUMENT_DELETED", "WEBHOOK_FAILED").
  - `targetResource`: `String`, required.
  - `targetId`: `String`, optional.
  - `ipAddress`: `String`, required.
  - `userAgent`: `String`, required.
  - `changes`: `mongoose.Schema.Types.Mixed`, default: {}.
  - `createdAt`: `Date`, default: `Date.now`.
* **Indexes**: `{ actorId: 1, createdAt: -1 }`, `{ action: 1, createdAt: -1 }`.
* **Ownership**: Admin Only.
