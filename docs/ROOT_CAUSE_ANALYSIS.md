# DoubtSetu — Root Cause Analysis

1. **HTTP 500 on Quiz Generation:** `questionGeneratorService.js` threw a plain `Error` when no `DocumentChunk` records existed, which the Express error middleware mapped to `500`. Fixed by throwing `ApiError.badRequest(..., "NO_DOCUMENT_CHUNKS")`.
2. **15,000ms Timeout on Quiz Generation:** `api.js` had a global `15000ms` timeout while Gemini `gemini-3.8-flash` took `19.2s–26s` for 5–10 MCQs with up to 20 uncapped chunks. Fixed by setting `timeout: 60000` on `quizService.generateQuiz` and capping prompt context to `8` chunks (`1200` chars each).
3. **`QuizSet` Validation Error:** `QuizSet.js` required `topicId` even when syllabus extraction fell back without creating a `Topic`. Fixed by making `subjectId` and `topicId` optional.
4. **Login Hanging:** Missing Axios timeouts and stopped backend server after system restart. Fixed with explicit timeouts and running backend daemon.
