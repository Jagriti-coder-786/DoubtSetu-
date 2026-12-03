# DoubtSetu — QA Report

## 1. Executed Test & Verification Summary

All checks below were executed after the final application code edit against the live production build (`dist/` + `NODE_ENV=production node server/index.js`) connected to MongoDB Atlas and Google Gemini (`gemini-3.1-flash-lite` with automatic fallback recovery and `gemini-embedding-001`):

| Check | Command | Result |
|---|---|---|
| JS syntax check | `npm run check` | **Passed** |
| Production Vite build | `npm run build` | **Passed** (`9.81s`, lazy-split route chunks) |
| Unit & Sandbox Security Suite | `npm test` (`tests/unit.test.js` + `tests/security.test.js`) | **22 passed, 0 failed** (`890ms`) |
| Live HTTP Integration Suite | `RUN_LIVE_TESTS=1 RUN_LIVE_AI=1 npm run test:integration` | **1 passed, 0 failed** (`30372ms`) |
| 10-Page Browser E2E + Contrast + Mobile Audit | `node qa/verify-10-pages.mjs` | **Passed** (`live10PageFlow: "passed"`) |

## 2. Detailed Coverage

- **Unit & Sandbox Security (`tests/unit.test.js`, `tests/security.test.js`)**:
  - Unassessed mastery (`score: null`), full/zero/partial credit, time-decay retention, recency weighting, hint penalty + `hintRate`, future/invalid attempt filtering.
  - Bounded adaptive `nextDifficulty`, prerequisite penalty ordering, daily time-budget enforcement, exam deadline ceiling, completed task preservation, empty syllabus behavior.
  - Page-aware chunk boundaries, empty page filtering, lexical + cosine hybrid retrieval ranking, citation provenance validation.
  - Isolated `node:vm` programming sandbox pass/fail evaluation, dangerous identifier blocking (`process`, `require`, `eval`, etc.), and infinite-loop timeout termination.
- **Live HTTP Integration (`tests/integration.test.js`)**:
  - Registration, login, session probe (`/api/auth/session`), refresh token rotation & **refresh token reuse detection** (stale rotated token revokes session), cross-user IDOR prevention (`404`), GridFS avatar upload, PDF upload & SHA-256 duplicate rejection (`409`).
  - Real PDF processing, Gemini topic extraction, hybrid-grounded tutor response + citations, chat rename, saved explanation, adaptive quiz generation + hint tracking + grading + duplicate answer lock (`409`), mastery update, planner generation + task toggle, weekly summary report, document deletion, JSON export, and account deletion.
- **Headless Chrome Browser QA (`qa/verify-10-pages.mjs`, `qa/browser-results.json`)**:
  - Audited **14 page-theme combinations** across all 10 routes in Desktop (`1440x900`) and Mobile (`390x844`):
    - **Minimum WCAG AA contrast observed**: `5.3:1` (**0** contrast issues).
    - **Mobile horizontal overflow issues**: **0** across all 10 pages.
    - **Page errors / console errors**: **0**.
  - Visually inspected desktop and mobile screenshots and fixed initial hero heading opacity fade, `.hero.identity` flex-wrapping on 390px mobile, Memory `Evidence` metric wrapping, and Tutor `.composer` overlap.

## 3. Unverified / Credential-Gated Items

- **SMTP Email Delivery**: `/api/auth/forgot`, `/api/auth/verify`, `/api/security/email`, and `/api/reports/weekly/send` are implemented with `nodemailer`, but live email delivery was not executed because `SMTP_HOST` / `MAIL_FROM` credentials are not configured in `.env` (those routes explicitly return `503` when unconfigured).
- **Scanned-Image PDF OCR Execution**: `server/ocr.js` (`tesseract.js` + pure-JS BMP conversion from PDF image objects) is implemented, syntax-checked, and integrated into `/api/documents/:id/process`, but was not executed against an actual raster-only scanned PDF during automated tests.
- **Non-JavaScript Programming Execution**: Deterministic VM test-case execution supports JavaScript; other languages fall back to Gemini rubric grading.
