# DoubtSetu — Complete Bug Audit

See also `docs/BUG_AUDIT_REPORT.md` and `docs/QUIZ_GENERATION_BUG_REPORT.md`.

## Summary of All Resolved Bugs
1. **Backend/Frontend Connectivity & Auth Timeouts:** Restarted Express on port `5000` and Vite on port `5173`; configured `timeout: 15000` on Axios and `10000ms`/`15000ms` on auth calls.
2. **Quiz Generation HTTP 500:** Replaced plain `Error` in `questionGeneratorService.js` with `ApiError.badRequest(..., "NO_DOCUMENT_CHUNKS")`.
3. **Quiz Generation 15s Timeout:** Set `timeout: 60000` on `POST /api/quizzes/generate`, capped prompt context to `8` chunks (`1200` chars max), and added safe diagnostic timing logs.
4. **QuizSet `topicId` Validation Error:** Made `subjectId` and `topicId` optional (`required: false`) in `server/src/models/QuizSet.js`.
5. **Dead Study Planner Buttons:** Wired `StudyPlannerPage.jsx` to `/api/analytics/revision-queue` and connected action buttons to `/quizzes` and `/ai-tutor`.
6. **Silent Error Swallowing:** Replaced `alert()` in `QuizCenterPage.jsx` with inline `genError` banner and added `saveError` feedback in `SettingsPage.jsx`.
7. **Mobile Horizontal Overflow:** Added `min-w-0 overflow-x-hidden` to `AppLayout.jsx` and `overflow-x: hidden` to `body`.
