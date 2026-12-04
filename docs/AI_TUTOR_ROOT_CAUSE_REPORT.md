# DoubtSetu — AI Tutor HTTP 500 Root Cause Report

## 1. Exact Root Cause of HTTP 500
- **Failing Endpoint:** `POST http://localhost:5174/api/tutor` (and all `POST`/`PATCH`/`DELETE` requests from Vite port `5174`).
- **Backend Error:** `ReferenceError: isProd is not defined` at `server/index.js:101`.
- **Cause:** When updating the CORS/origin middleware in `server/index.js` to allow `http://localhost:5174` in development, `isProd` was referenced instead of `process.env.NODE_ENV !== 'production'`.

## 2. Fix Implemented
- **`server/index.js` (line 101):** Replaced `!isProd` with `process.env.NODE_ENV !== 'production'`.
- **`server/index.js` (lines 949–952):** Added `Array.isArray(...)` guards in `publicQuiz(q)` so `GET /api/quizzes` never throws on legacy MongoDB documents.

## 3. Verification Results
- **Live `POST http://localhost:5174/api/tutor` (with `Origin: http://localhost:5174`):** Returned **HTTP 200** with a real Gemini response and persisted `chatId`.
- **Automated Test Suite (`npm test`):** **221 passed, 0 failed, 0 skipped**.
