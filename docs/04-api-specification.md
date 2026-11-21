# DOUBTSETU — REST API Specification

**Document Reference:** `DOC-API-004`  
**Version:** 1.0.0  
**Protocol:** HTTPS / TLS 1.3  
**Content-Type:** `application/json` (Standard endpoints) / `text/event-stream` (AI Streaming)  
**Standard Error Schema:** RFC 7807 Problem Details

---

## 1. Global API Standards

### Standard Success Envelope
```json
{
  "success": true,
  "data": {},
  "meta": {
    "timestamp": "2026-11-21T21:40:00.000Z",
    "requestId": "req_8f921ab0",
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 45,
      "totalPages": 3
    }
  }
}
```

### Standard Error Envelope (RFC 7807 Inspired)
```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "The email or password provided is incorrect.",
    "details": [],
    "requestId": "req_8f921ab0",
    "timestamp": "2026-11-21T21:40:00.000Z"
  }
}
```

### HTTP Status Code Conventions
* `200 OK`: Request succeeded with data payload.
* `201 Created`: Entity successfully created.
* `400 Bad Request`: Input validation failed (Joi/Zod details returned).
* `401 Unauthorized`: Missing, expired, or invalid JWT access token.
* `403 Forbidden`: Authenticated user lacks required role (`STUDENT` vs `ADMIN`) or does not own the requested resource.
* `404 Not Found`: Target resource does not exist or belongs to another tenant.
* `422 Unprocessable Entity`: Semantic logic violation (e.g., submitting quiz before starting).
* `429 Too Many Requests`: Rate limit exceeded (includes `Retry-After` header).
* `500 Internal Server Error`: Unhandled server exception (logged with stack trace in internal telemetry, masked to client).

---

## 2. API Endpoints by Module

---

### Module 1: `/api/auth` (Authentication & Session Management)

#### `POST /api/auth/register`
* **Auth**: Public
* **Rate Limit**: 5 requests / 15 min per IP
* **Body**:
  ```json
  {
    "email": "student@example.com",
    "password": "StrongPassword123!",
    "fullName": "Aarav Patel",
    "targetExam": "JEE Advanced 2027",
    "targetExamDate": "2027-05-20"
  }
  ```
* **Response `201 Created`**:
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "id": "664fa8120b41c3001a1e0001",
        "email": "student@example.com",
        "fullName": "Aarav Patel",
        "role": "STUDENT",
        "planTier": "FREE"
      },
      "accessToken": "eyJhbGciOiJIUzI1NiIsIn..."
    }
  }
  ```
* **Cookie**: `refreshToken` (HttpOnly, Secure, SameSite=Strict, 7 days)
* **Errors**: `400` (Validation), `409` (Email already registered).

#### `POST /api/auth/login`
* **Auth**: Public
* **Rate Limit**: 10 requests / 15 min per IP
* **Body**:
  ```json
  {
    "email": "student@example.com",
    "password": "StrongPassword123!"
  }
  ```
* **Response `200 OK`**: Same format as register. Sets `refreshToken` cookie.
* **Errors**: `400` (Validation), `401` (Invalid credentials), `429` (Rate limited).

#### `POST /api/auth/refresh`
* **Auth**: Public (Cookie-gated)
* **Cookie**: `refreshToken`
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "data": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsIn..."
    }
  }
  ```
* **Errors**: `401` (Invalid/Revoked token - triggers full family revocation if reused).

#### `POST /api/auth/logout`
* **Auth**: Public (Cookie-gated)
* **Response `200 OK`**: Clears `refreshToken` cookie, invalidates database record.

#### `POST /api/auth/forgot-password`
* **Auth**: Public
* **Body**: `{ "email": "student@example.com" }`
* **Response `200 OK`**: Always returns success to prevent user enumeration.

#### `POST /api/auth/reset-password`
* **Auth**: Public
* **Body**: `{ "token": "a9f82...", "newPassword": "NewStrongPassword123!" }`
* **Response `200 OK`**: `{ "success": true, "message": "Password updated successfully." }`

#### `GET /api/auth/me`
* **Auth**: Required (`STUDENT` or `ADMIN`)
* **Response `200 OK`**: Full sanitized profile with current quota usage and streak status.

---

### Module 2: `/api/documents` (Document Storage & Processing)

#### `POST /api/documents/upload-intent`
* **Auth**: Required (`STUDENT`)
* **Body**:
  ```json
  {
    "title": "NCERT Physics Class 12 Chapter 3",
    "fileName": "physics_ch3.pdf",
    "fileSize": 14205820,
    "documentType": "STUDY_MATERIAL",
    "subjectId": "664fa8120b41c3001a1e0020"
  }
  ```
* **Validation**: `fileSize` <= 15MB (Free) or 50MB (Pro); MIME: `application/pdf`. Checks user active document quota.
* **Response `201 Created`**:
  ```json
  {
    "success": true,
    "data": {
      "documentId": "664fa8120b41c3001a1e0099",
      "uploadUrl": "https://doubtsetu-storage.r2.cloudflarestorage.com/...",
      "storageKey": "users/664fa812/docs/phys_ch3_a9b1.pdf",
      "expiresInSeconds": 900
    }
  }
  ```

#### `POST /api/documents/confirm-upload`
* **Auth**: Required (`STUDENT`)
* **Body**:
  ```json
  {
    "documentId": "664fa8120b41c3001a1e0099",
    "fileSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
  }
  ```
* **Behavior**: Validates object exists in storage; verifies duplicate SHA-256 hasn't been uploaded by user; enqueues `pdf-processing-queue` job in BullMQ.
* **Response `202 Accepted`**:
  ```json
  {
    "success": true,
    "data": {
      "documentId": "664fa8120b41c3001a1e0099",
      "status": "PROCESSING",
      "queueJobId": "job_9981"
    }
  }
  ```

#### `GET /api/documents`
* **Auth**: Required (`STUDENT`)
* **Query**: `?page=1&limit=20&subjectId=...&status=COMPLETED`
* **Response `200 OK`**: Paginated list of student documents with page counts and chunk metrics.

#### `GET /api/documents/:id/status`
* **Auth**: Required (`STUDENT`)
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "data": {
      "documentId": "664fa8120b41c3001a1e0099",
      "status": "COMPLETED",
      "totalPages": 42,
      "chunksIndexed": 128,
      "error": null
    }
  }
  ```

#### `DELETE /api/documents/:id`
* **Auth**: Required (`STUDENT`)
* **Behavior**: Soft-deletes `document`, cascades deletion to `documentChunks` (removes from vector index), and enqueues background file deletion from S3/R2.
* **Response `200 OK`**: `{ "success": true, "message": "Document deleted." }`

---

### Module 3: `/api/syllabus` & `/api/subjects` & `/api/topics`

#### `POST /api/syllabus/extract-preview`
* **Auth**: Required (`STUDENT`)
* **Body**: `{ "documentId": "664fa8120b41c3001a1e0099" }`
* **Response `200 OK`**: Structured tree of proposed Subjects, Units, and Topics extracted via Gemini 1.5 Flash.

#### `POST /api/syllabus/confirm-tree`
* **Auth**: Required (`STUDENT`)
* **Body**:
  ```json
  {
    "documentId": "664fa8120b41c3001a1e0099",
    "subjects": [
      {
        "name": "Physics",
        "topics": [
          { "title": "Electric Charges and Fields", "unitName": "Electrostatics", "sequenceOrder": 1 },
          { "title": "Electrostatic Potential", "unitName": "Electrostatics", "sequenceOrder": 2 }
        ]
      }
    ]
  }
  ```
* **Response `201 Created`**: Inserts verified records into `subjects` and `topics`, links chunks, and initializes `topicMastery` records at `masteryScore: 0`.

#### `GET /api/subjects`
* **Auth**: Required (`STUDENT`)
* **Response `200 OK`**: Array of subjects with topic counts and mastery percentages.

#### `GET /api/subjects/:subjectId/topics`
* **Auth**: Required (`STUDENT`)
* **Response `200 OK`**: Hierarchical list of topics grouped by unit with current mastery tier.

---

### Module 4: `/api/ai` (Socratic Tutoring & RAG Engine)

#### `POST /api/ai/ask` (Streaming SSE)
* **Auth**: Required (`STUDENT`)
* **Rate Limit**: 15 requests / min; checks daily plan quota (e.g. 15 for Free, 300 for Pro).
* **Headers**: `Accept: text/event-stream`
* **Body**:
  ```json
  {
    "conversationId": "664fa8120b41c3001a1e0055",
    "subjectId": "664fa8120b41c3001a1e0020",
    "topicId": "664fa8120b41c3001a1e0040",
    "query": "Why does electric field vanish inside a conductor in electrostatic equilibrium?",
    "stage": "HINT"
  }
  ```
* **Response `200 OK` (Streamed Events)**:
  ```
  event: metadata
  data: {"retrievedChunks": 3, "groundedPages": [14, 15], "stage": "HINT"}

  event: token
  data: {"token": "Think"}

  event: token
  data: {"token": " about"}

  event: token
  data: {"token": " what"}

  event: token
  data: {"token": " happens to free electrons when an external field is applied... [Page 14]"}

  event: done
  data: {"messageId": "664fa8120b41c3001a1e0999", "done": true}
  ```
* **Abstention Response (If similarity < 0.72)**:
  ```
  event: abstention
  data: {"reason": "OUT_OF_SYLLABUS", "message": "This concept is not present in your uploaded syllabus materials."}
  ```

#### `POST /api/ai/explain` & `POST /api/ai/answer`
* **Auth**: Required (`STUDENT`)
* **Behavior**: Transitions conversational state machine to `EXPLANATION` or `ANSWER`, generating corresponding depth with marking rubrics.

---

### Module 5: `/api/quizzes` & `/api/recall`

#### `POST /api/quizzes/generate`
* **Auth**: Required (`STUDENT`)
* **Body**:
  ```json
  {
    "subjectId": "664fa8120b41c3001a1e0020",
    "topicId": "664fa8120b41c3001a1e0040",
    "count": 5,
    "quizType": "MCQ",
    "difficulty": "MEDIUM"
  }
  ```
* **Response `201 Created`**: Sanitized quiz without correct answers or rationales:
  ```json
  {
    "success": true,
    "data": {
      "quizSetId": "664fa8120b41c3001a1e0500",
      "questions": [
        {
          "questionId": "q_1",
          "prompt": "What is the net electric flux through a closed Gaussian surface enclosing no charge?",
          "options": ["Zero", "q / epsilon_0", "Infinite", "Dependent on shape"],
          "sourcePage": 18
        }
      ]
    }
  }
  ```

#### `POST /api/quizzes/:id/submit`
* **Auth**: Required (`STUDENT`)
* **Body**:
  ```json
  {
    "durationSeconds": 145,
    "responses": [
      { "questionId": "q_1", "selectedOption": 0, "timeSpentSeconds": 25 }
    ]
  }
  ```
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "data": {
      "attemptId": "664fa8120b41c3001a1e0600",
      "accuracy": 100,
      "correctCount": 5,
      "totalQuestions": 5,
      "scoreDelta": 12,
      "newMasteryScore": 78,
      "masteryStatus": "GOOD",
      "nextRevisionDate": "2026-11-28T00:00:00.000Z",
      "solutions": [
        {
          "questionId": "q_1",
          "correctIndex": 0,
          "explanation": "By Gauss's Law, Phi = Q_enclosed / epsilon_0. Since Q_enclosed = 0, flux is 0."
        }
      ]
    }
  }
  ```

---

### Module 6: `/api/mastery` & `/api/study-plans`

#### `GET /api/mastery/heatmap`
* **Auth**: Required (`STUDENT`)
* **Query**: `?subjectId=...`
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "data": {
      "overallMasteryPercentage": 64,
      "statusBreakdown": {
        "CRITICAL": 3,
        "WEAK": 5,
        "DEVELOPING": 12,
        "GOOD": 18,
        "MASTERED": 7
      },
      "topics": [
        {
          "topicId": "664fa8120b41c3001a1e0040",
          "title": "Gauss's Law Applications",
          "subjectName": "Physics",
          "masteryScore": 28,
          "status": "CRITICAL",
          "nextRevisionDate": "2026-11-22T00:00:00.000Z",
          "daysSinceLastRevision": 6
        }
      ]
    }
  }
  ```

#### `GET /api/study-plans/daily`
* **Auth**: Required (`STUDENT`)
* **Response `200 OK`**: Returns today's algorithmic schedule (Critical decay items, spaced repetitions, and target exam countdown progress).

---

### Module 7: `/api/payments` & `/api/subscriptions`

#### `POST /api/payments/create-order`
* **Auth**: Required (`STUDENT`)
* **Body**: `{ "planId": "PRO_ANNUAL" }`
* **Response `201 Created`**:
  ```json
  {
    "success": true,
    "data": {
      "orderId": "order_Kz891Lm90",
      "amount": 449900,
      "currency": "INR",
      "razorpayKeyId": "rzp_live_..."
    }
  }
  ```

#### `POST /api/payments/verify`
* **Auth**: Required (`STUDENT`)
* **Body**:
  ```json
  {
    "razorpayPaymentId": "pay_98a72b",
    "razorpayOrderId": "order_Kz891Lm90",
    "razorpaySignature": "4f9b28a..."
  }
  ```
* **Response `200 OK`**: `{ "success": true, "planTier": "PRO", "validUntil": "2027-11-21" }`

#### `POST /api/payments/webhook`
* **Auth**: Public (Razorpay Signature Gated via `X-Razorpay-Signature`)
* **Behavior**: Validates HMAC signature; enforces idempotency; updates payment and subscription records.
* **Response `200 OK`**: `{ "status": "acknowledged" }`

---

### Module 8: `/api/admin` (Platform Management & Auditing)

#### `GET /api/admin/overview`
* **Auth**: Required (`ADMIN`)
* **Response `200 OK`**: Total users, Pro conversion rate, active token spend, queue latency.

#### `GET /api/admin/queues`
* **Auth**: Required (`ADMIN`)
* **Response `200 OK`**: BullMQ counts: `{ active: 4, waiting: 12, completed: 582, failed: 2 }`.

#### `POST /api/admin/queues/retry-failed`
* **Auth**: Required (`ADMIN`)
* **Body**: `{ "queueName": "pdf-processing-queue", "jobId": "job_9981" }`
* **Response `200 OK`**: `{ "success": true, "message": "Job re-enqueued." }`
