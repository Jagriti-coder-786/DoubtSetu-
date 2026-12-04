# DoubtSetu — Security Report

- **Authentication & Isolation:** JWT + refresh token rotation + strict `userId` tenant isolation.
- **Assessment Security:** Hidden answer keys during active exams; server-side grading only.
- **Code Execution Sandbox:** `tests/security.test.js` (3/3 passed) — blocks dangerous identifiers and terminates infinite loops via timeout.
- **Secrets:** `.env` and `server/.env` excluded from Git and standalone release ZIP.
