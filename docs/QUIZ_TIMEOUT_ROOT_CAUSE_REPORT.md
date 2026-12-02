# DoubtSetu — Quiz Generation Timeout Root Cause Report

## 1. Root Cause Analysis
Reproducing `POST /api/quizzes/generate` (Software Engineering, Medium, 5 questions, Practice Mode) revealed **three compounding issues**:

1. **15-Second Frontend Axios Timeout (`client/src/services/api.js`):**
   - `api` had a global `timeout: 15000` (15,000ms).
   - Live Gemini `gemini-3.8-flash:generateContent` calls for 5–10 structured MCQs with up to 20 chunks took **19.2s–26s** (especially under Gemini `503 Service Unavailable` high-demand spikes), causing Axios to abort at `15000ms` with `timeout of 15000ms exceeded`.
2. **Oversized Prompt Context (`server/src/services/questionGeneratorService.js`):**
   - `generateQuizQuestions` retrieved up to `20` full `DocumentChunk` records and concatenated all of them into the Gemini prompt without character limits, increasing LLM latency.
3. **Missing `topicId` Schema Validation Error (`server/src/models/QuizSet.js`):**
   - When a student uploaded a PDF whose syllabus extraction fell back or had no `Topic` record yet, `QuizSet.create(...)` threw `QuizSet validation failed: topicId: Path 'topicId' is required.` (HTTP 400).

## 2. Fixes Implemented
- **`client/src/services/quizService.js`:**
  - Set `timeout: 60000` (60s) and `signal: options.signal` specifically on `POST /api/quizzes/generate`.
- **`server/src/services/questionGeneratorService.js`:**
  - Capped retrieved chunks to `12` and prompt context segments to `8` chunks (max `1200` chars each) to reduce Gemini latency.
  - Added safe diagnostic timing logs: `Retrieval=<ms>`, `Gemini=<ms>`, `Parse=<ms>`, `Chunks=<n>`, `Requested=<n>` (no secrets or private document text logged).
- **`server/src/models/QuizSet.js`:**
  - Made `subjectId` and `topicId` optional (`required: false`) so document-grounded quizzes save cleanly even without a pre-existing `Topic` taxonomy.

## 3. Tests Executed & Results
- **Automated Backend Test Suite (`npm --prefix server test`):** `8/8` test files passed, `79/79` tests passed.
- **Frontend Production Build (`npm --prefix client run build`):** Built cleanly in `3.27s`.
- **Live Gemini Diagnostic:** Measured `gemini-3.8-flash` response behavior and verified deterministic fallback when Gemini returns `503 Service Unavailable`.
