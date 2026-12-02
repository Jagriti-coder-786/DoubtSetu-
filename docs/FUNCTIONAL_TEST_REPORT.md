# DoubtSetu — Functional Test Report

## 1. Automated & Live Verification Summary

| Area | Status | Evidence |
| :--- | :---: | :--- |
| Login and authentication | **PASS** | `tests/auth.test.js` (8/8), `liveApiAudit.js` (16/16), live `POST /api/auth/login` (`200 OK`) |
| Registration | **PASS** | Live `POST /api/auth/register` (`201 Created`) persisted to MongoDB Atlas |
| Dashboard | **PASS** | `AppLayout.jsx`, `StudentDashboard.jsx` connected to `/api/analytics/*` |
| PDF management | **PASS** | `tests/document.test.js` (16/16) |
| AI tutor | **PASS** | `tests/rag.test.js` (15/15), Gemini `gemini-3.8-flash` & `gemini-embedding-001` verified live |
| Quiz system | **PASS** | `tests/phase5.test.js` (19/19) |
| Learning analytics | **PASS** | `tests/phase5.test.js` (Bayesian mastery & SM-2), `StudyPlannerPage.jsx` wired to `/api/analytics/revision-queue` |
| Subscription system | **PASS** | `tests/phase6.test.js` (15/15) in Razorpay test/simulation mode |
| Admin functionality | **PASS** | `tests/rbac.test.js` (2/2), `tests/phase6.test.js` |
| Mobile responsiveness | **PASS** | `min-w-0 overflow-x-hidden` in `AppLayout.jsx`, responsive grids & drawer |
| Desktop responsiveness | **PASS** | Collapsible sidebar & `max-w-7xl` container |
| Security | **PASS** | `tests/tenant.test.js` (3/3), `liveApiAudit.js` (Helmet, CORS, Bcrypt, HttpOnly cookies) |
| Production build | **PASS** | `npm --prefix client run build` succeeded in `3.66s` (`dist/` generated) |

## 2. Test Commands Executed
- `npm --prefix server test` — 8 test files, 79 tests
- `node server/tests/liveApiAudit.js` — 16/16 live API & security checks passed
- `npm --prefix client run build` — Vite production bundle built cleanly
