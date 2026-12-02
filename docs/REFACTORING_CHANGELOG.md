# DoubtSetu — Refactoring Changelog

## Summary of Changes
1. **Authentication & API Resilience (`client/src/services/api.js`, `client/src/store/authStore.js`):**
   - Added `timeout: 15000` to Axios client and `10000ms`/`15000ms` timeouts to auth requests so login/register never hang indefinitely.
   - Added `clearError` action to `useAuthStore`.
2. **Identity Replacement (`Aarav Patel` → `Ruhi Singh`):**
   - Updated `client/src/pages/public/RegisterPage.jsx`, `server/tests/auth.test.js`, `server/tests/liveApiAudit.js`, `docs/01-product-requirements.md`, `docs/03-database-design.md`, and `docs/04-api-specification.md`.
3. **Study Planner & Settings Fixes (`client/src/pages/student/StudyPlannerPage.jsx`, `SettingsPage.jsx`):**
   - Replaced static placeholder cards and dead buttons in `StudyPlannerPage.jsx` with live `/api/analytics/revision-queue` integration and working navigation to `/quizzes` and `/ai-tutor`.
   - Added explicit `saveError` feedback in `SettingsPage.jsx`.
4. **UI & Responsiveness (`client/src/components/layout/AppLayout.jsx`, `client/src/index.css`):**
   - Replaced heavy glassmorphism blur with clean, high-contrast SaaS surface utilities (`.glass-panel`, `.glass-card`).
   - Added `min-w-0 overflow-x-hidden` to `AppLayout.jsx` and `overflow-x: hidden` to `body`.
5. **QA & Audit Documentation (`docs/`):**
   - Added `BUG_AUDIT_REPORT.md`, `FUNCTIONAL_TEST_REPORT.md`, `RESPONSIVENESS_AUDIT.md`, `SECURITY_AUDIT.md`, and `REFACTORING_CHANGELOG.md`.
