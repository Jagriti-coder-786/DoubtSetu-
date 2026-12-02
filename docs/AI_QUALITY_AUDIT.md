# DoubtSetu — AI Quality Audit

## 1. Root Causes Identified
1. **Syllabus Parser Model Quota (`429 Too Many Requests`):** `GEMINI_MODEL_SYLLABUS_PARSER` was configured to `gemini-pro-latest` (`gemini-3.1-pro`), which had `limit: 0` on the free tier, causing every PDF syllabus extraction to fail and fall back to heuristic parsing.
   - **Fix:** Updated `GEMINI_MODEL_SYLLABUS_PARSER` to `gemini-3.8-flash` in `server/src/config/env.js`, `server/.env`, and `.env`.
2. **Quiz Generation `Topic` Validation & Timeout:** `QuizSet` required `topicId` while `quizService.js` passed `name` instead of `title` to `Topic.create(...)`, and Axios had a `15000ms` timeout.
   - **Fix:** Fixed `Topic.create({ title })` in `quizService.js`, set `timeout: 60000` on `quizService.generateQuiz`, and capped prompt context to `8` chunks (`1200` chars max).
