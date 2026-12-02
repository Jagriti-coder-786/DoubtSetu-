# DoubtSetu — Quiz Generation HTTP 500 Bug Report

## 1. Original Error
- **Page:** `http://localhost:5173/quizzes`
- **Failing Endpoint:** `POST /api/quizzes/generate`
- **Observed UI Error:** `Failed to generate quiz: Request failed with status code 500` via `alert()`, with the modal showing `"Generating MCQs..."` during the request.

## 2. Root Cause Analysis
1. **Backend (`server/src/services/questionGeneratorService.js`):**
   - When a student had no uploaded/processed PDF chunks (`DocumentChunk.find(...)` returned empty), `generateQuizQuestions()` threw a plain `new Error("No processed documents or curriculum chunks found to generate questions from. Please upload a PDF first.")` instead of an `ApiError`.
   - The centralized error handler treats plain `Error` instances without `statusCode` as **HTTP 500 Internal Server Error**.
2. **Frontend (`client/src/pages/student/QuizCenterPage.jsx`):**
   - Used `alert("Failed to generate quiz: " + (err.response?.data?.detail || err.message))`.
   - Because the backend returns `{ success: false, error: { message, code } }` (not `detail`), `err.response?.data?.detail` was `undefined`, causing the UI to display `"Request failed with status code 500"` instead of the actual actionable message.

## 3. Files Changed
- `server/src/services/questionGeneratorService.js`:
  - Imported `ApiError` from `../utils/apiError.js`.
  - Replaced plain `Error` throws with `ApiError.badRequest(..., "NO_DOCUMENT_CHUNKS")` and `ApiError.badRequest(..., "MISSING_USER_ID")` so missing document context returns **HTTP 400** with a clear error code and message.
- `client/src/pages/student/QuizCenterPage.jsx`:
  - Added `genError` state and inline error alert banner inside the Generate Quiz modal.
  - Replaced `alert()` with `setGenError(err.response?.data?.error?.message || err.message || "Failed to generate quiz.")`.
  - Ensured `generating` state resets in `finally` and `genError` clears when reopening or resubmitting.

## 4. Tests Executed & Results
- **Live Reproduction & Verification (`POST /api/quizzes/generate`):**
  - Before fix: `HTTP 500` with plain `Error`.
  - After fix: `HTTP 400` with `{ success: false, error: { code: "NO_DOCUMENT_CHUNKS", message: "No processed documents or curriculum chunks found to generate questions from. Please upload a PDF first." } }`.
- **Automated Backend Test Suite (`npm --prefix server test`):**
  - `tests/phase5.test.js` (19/19), `tests/phase6.test.js` (15/15), `tests/document.test.js` (16/16), `tests/rag.test.js` (15/15), `tests/auth.test.js` (8/8), `tests/rbac.test.js` (2/2), `tests/tenant.test.js` (3/3), `tests/health.test.js` (1/1).
- **Frontend Production Build (`npm --prefix client run build`):**
  - Passed cleanly in `4.21s`.
