# DOUBTSETU — Testing Strategy & Quality Assurance

**Document Reference:** `DOC-TST-010`  
**Version:** 1.0.0  
**Testing Frameworks:** Vitest + Supertest + MongoDB Memory Server  
**Coverage Target:** >85% Branch Coverage on Core Learning, Auth, and RAG Engines

---

## 1. Test Pyramid & Quality Gate

```
                       ┌──────────────────────┐
                       │     E2E JOURNEYS     │  5 Critical User Journeys
                       ├──────────────────────┤
                       │  INTEGRATION / API   │  Supertest REST APIs,
                       │     (Supertest)      │  Auth & Tenant Isolation
                       ├──────────────────────┤
                       │     UNIT TESTS       │  Vitest: Algorithms, SM-2,
                       │      (Vitest)        │  Chunking, Citation Verifier
                       └──────────────────────┘
```

---

## 2. Unit Testing Suites (Vitest)

### Suite A: Memory Heatmap & Mastery Algorithm (`test/unit/mastery.test.js`)
* **Test Case 1 (Cold Start Protection)**: Verify that a student with 1 attempt and 100% correct answers has their mastery score capped at $\le 60\%$ due to the Laplace smoothing prior and minimum attempt damping ($N < 3$).
* **Test Case 2 (Speed Modifier Impact)**: Assert that identical accuracy with $T_{\text{response}} > 1.25 \times T_{\text{target}}$ yields an $S=0.85$ penalty compared to $T_{\text{response}} \le 0.75 \times T_{\text{target}}$ ($S=1.05$).
* **Test Case 3 (SM-2 Logarithmic Decay)**: Assert that after 14 elapsed days ($\Delta t = 14$) without revision, a topic with score 80 decays to $< 40$, transitioning its status from `GOOD` to `WEAK`.

### Suite B: Citation Verifier & Grounding Guardrail (`test/unit/citations.test.js`)
* **Test Case 1 (Valid Citations)**: Input generated text with `[Page 14]` and `[Page 15]`. Provided valid pages: `[14, 15, 16]`. Assert text is untouched and verified pages array equals `[14, 15]`.
* **Test Case 2 (Hallucinated Citations)**: Input generated text with `[Page 99]` and `[Page 14]`. Provided valid pages: `[14]`. Assert `[Page 99]` is cleanly stripped from user text and security telemetry warning is fired.

### Suite C: Semantic Chunking Engine (`test/unit/chunker.test.js`)
* **Test Case 1 (Boundary Respect)**: Assert chunker does not split mid-sentence or mid-LaTeX formula (`$$...$$`).
* **Test Case 2 (Overlap Maintenance)**: Verify that consecutive chunks maintain exactly $\sim 100$ tokens of continuous textual overlap to preserve context continuity.

---

## 3. Integration & API Testing Suites (Supertest)

### Suite D: Authentication & Token Lifecycle (`test/integration/auth.test.js`)
```javascript
import request from "supertest";
import { describe, it, expect } from "vitest";
import app from "../../src/app.js";

describe("Authentication & Refresh Token Security", () => {
  it("should enforce sliding token rotation and revoke old refresh token", async () => {
    // 1. Login
    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "student@example.com", password: "Password123!" });
    
    expect(loginRes.status).toBe(200);
    const cookie = loginRes.headers["set-cookie"];

    // 2. Perform Refresh
    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", cookie);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeDefined();

    // 3. Attempt replay attack with old cookie (Breach Detection)
    const replayRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", cookie);

    expect(replayRes.status).toBe(401);
  });
});
```

### Suite E: Zero-Trust Document Isolation (`test/integration/tenantIsolation.test.js`)
* **Test Case 1 (Cross-Tenant Leakage Prevention)**:
  - User A uploads a document and chunks are indexed.
  - User B invokes `$vectorSearch` through `/api/ai/ask` with a query identical to User A's document content.
  - Assert that User B receives `0` chunks and triggers the `OUT_OF_SYLLABUS` abstention response. User A's content must never be visible to User B.
* **Test Case 2 (Forbidden Deletion)**:
  - User B attempts `DELETE /api/documents/:id` targeting User A's `documentId`.
  - Assert response is strictly `404 Not Found` (masked) or `403 Forbidden`.

---

## 4. Grounding & RAG Evaluation Metrics

| Metric | Target | Evaluation Method |
| :--- | :--- | :--- |
| **Grounding Precision** | $>98\%$ | Percentage of generated answers where every cited page actually contains the concept. |
| **Abstention Accuracy** | $100\%$ | When tested with deliberately out-of-syllabus questions (e.g. quantum chromodynamics in a 10th grade biology syllabus), system must cleanly abstain. |
| **Structured Output Validity**| $>99.5\%$ | JSON schema parsing pass rate for AI-generated quiz sets. |
| **Citation Format Compliance**| $100\%$ | Every citation conforms to the canonical `[Page X]` syntax. |

---

## 5. End-to-End Critical User Journeys (CUJs)

### CUJ-1: Socratic Learning Onboarding
1. Register user & authenticate session.
2. Request upload intent for a 15-page syllabus PDF.
3. Simulate background ingestion completion in BullMQ.
4. Review extracted syllabus tree and confirm topics.
5. Ask Socratic question on Topic 1 → Assert `HINT` event stream received.
6. Request explanation → Assert `EXPLANATION` stream with `[Page X]` citations.
7. Request full answer → Assert structured exam rubric returned.

### CUJ-2: Active Recall & Memory Decay Loop
1. Generate a 5-question MCQ quiz on Topic 1.
2. Submit attempt with 4/5 correct answers in 90 seconds.
3. Assert `topicMastery` record is created with `masteryScore: 72` (Developing).
4. Advance system clock by 10 days and execute midnight decay worker.
5. Query `/api/mastery/heatmap` → Assert `masteryScore` has decayed to `44` (`WEAK` tier).
6. Verify Topic 1 appears at the top of `/api/study-plans/daily` revision queue.

---

## 6. Measurable Acceptance Criteria

* **Security**: Zero critical or high vulnerabilities flagged by `npm audit` and SAST scans.
* **Performance**: Sub-second TTFT (Time-to-First-Token) on 95% of AI streaming sessions.
* **Reliability**: BullMQ job failure rate $< 0.1\%$ with automated 3-tier exponential backoff.
* **Data Integrity**: $100\%$ of Mongoose tenant-bound queries pass through the `userId` security filter.
