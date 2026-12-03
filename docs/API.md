# API Reference

Base URL: `/api` (same-origin HTTPS in production; proxied by Vite in development).
All private endpoints require valid `ds_access` HttpOnly JWT cookie paired with an active MongoDB `Session`.

## Health & Authentication

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Database connectivity, AI & SMTP configuration status |
| `GET` | `/api/auth/session` | Non-401 session probe + transparent refresh rotation |
| `GET` | `/api/auth/me` | Current authenticated user (`401` if unauthenticated) |
| `POST` | `/api/auth/register` | Create account (`name`, `email`, `password`) |
| `POST` | `/api/auth/login` | Authenticate and create rotating session |
| `POST` | `/api/auth/refresh` | Rotate refresh token with reuse-detection revocation |
| `POST` | `/api/auth/logout` | Revoke active session and clear cookies |
| `POST` | `/api/auth/forgot` | Issue 30-min password reset link (requires SMTP) |
| `POST` | `/api/auth/reset` | Consume single-use reset token and revoke all sessions |
| `POST` | `/api/auth/verify` | Send verification email (requires SMTP) |
| `POST` | `/api/auth/confirm-email` | Confirm email verification or pending email change |

## Profile, Security & Data Export

| Method | Path | Description |
|---|---|---|
| `PATCH` | `/api/profile` | Update `name`, `course`, `year` |
| `POST` / `GET` / `DELETE` | `/api/profile/avatar` | Upload (PNG/JPEG/WebP <= 1 MB), fetch, or remove profile avatar in GridFS |
| `PATCH` | `/api/preferences` | Update `theme`, `motion`, `language`, `mode`, `minutes`, `difficulty`, `darkReader`, `reminders`, `weekly` |
| `POST` | `/api/security/password` | Reauthenticated password change (revokes other sessions) |
| `POST` | `/api/security/email` | Reauthenticated email change request (requires SMTP) |
| `GET` / `DELETE` | `/api/sessions` | List active sessions / revoke all other sessions |
| `DELETE` | `/api/sessions/:id` | Revoke a specific session |
| `GET` | `/api/export` | Export all user-owned records as JSON |
| `DELETE` | `/api/account` | Password + `"DELETE"` verified permanent account & GridFS cleanup |

## Documents & Reader

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/documents` | List user's uploaded documents |
| `POST` | `/api/documents` | Multipart PDF upload (`pdf`, <= 20 MB), SHA-256 duplicate check |
| `GET` | `/api/documents/:id` | Document metadata, chapters, topics, bookmarks, notes |
| `GET` | `/api/documents/:id/pdf` | Stream raw PDF from GridFS |
| `POST` | `/api/documents/:id/process` | Extract text (+ Tesseract OCR on scanned pages), Gemini syllabus analysis, vector chunk indexing |
| `PATCH` | `/api/documents/:id` | Rename document, persist `position`, `bookmarks`, or `notes` |
| `DELETE` | `/api/documents/:id` | Transactionally delete document, GridFS binary, chunks, quizzes, attempts, chats, and rebuild plan |

## AI Tutor & Saved Explanations

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/tutor` | Hybrid-grounded tutor (`Accept: text/event-stream` SSE progress & validated JSON result; supports abort signal) |
| `POST` | `/api/tutor/practice` | Record evaluated embedded recall check into `Attempt` |
| `GET` / `DELETE` | `/api/chats` | List or clear all tutoring conversations |
| `GET` / `PATCH` / `DELETE` | `/api/chats/:id` | Load, rename (`title`), or delete conversation |
| `GET` / `POST` | `/api/saved-explanations` | List or save AI explanations |
| `DELETE` | `/api/saved-explanations/:id` | Remove saved explanation |

## Adaptive Assessments, Memory, Planner & Reports

| Method | Path | Description |
|---|---|---|
| `GET` / `POST` | `/api/quizzes` | List recent quizzes or generate first question (`mcq`, `tf`, `fill_blank`, `short`, `descriptive`, `application`, `programming`, `mixed`) |
| `GET` | `/api/quizzes/:id` | Load active/completed assessment (answer keys omitted while pending) |
| `POST` | `/api/quizzes/:id/hint` | Reveal source hint and record hint usage on active question |
| `POST` | `/api/quizzes/:id/answer` | Evaluate answer (`Attempt` + `Plan` update inside optional transaction; duplicate-protected) |
| `POST` | `/api/quizzes/:id/next` | Generate next adaptive/fixed question |
| `GET` | `/api/mastery` | Deterministic topic mastery scores, history & 28-day activity |
| `POST` | `/api/mastery/insights` | Grounded AI coach recommendations based on real mastery |
| `GET` / `POST` | `/api/plan` | Load or regenerate budget-constrained study plan |
| `PATCH` | `/api/plan/tasks/:id` | Toggle task completion or reschedule within budget & deadline |
| `POST` | `/api/plan/reschedule-missed` | Shift past-due incomplete tasks forward into available days |
| `GET` | `/api/dashboard` | Aggregated user materials, mastery, focus tasks & activity |
| `GET` / `POST` | `/api/reports/weekly` / `.../send` | Generate 7-day learning summary (and optionally send via SMTP) |
