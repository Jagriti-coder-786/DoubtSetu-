# DoubtSetu 2.2 — QA Report

## 1. Executed Test & Verification Summary

All checks below were executed after applying `DoubtSetu-2.2-repair` and fixing `tutorSchema.mermaid` in `server/ai.js`:

| Check | Command | Result |
|---|---|---|
| 2.2 Repair Preflight & Apply | `python apply-repair.py . --check` / `apply-repair.py .` | **Passed** |
| JS syntax check | `npm run check` | **Passed** |
| Production Vite build | `npm run build` | **Passed** (`10.15s`) |
| Unit, Security, Academic Core & 2.2 Quality Suite | `npm test` | **94 passed, 0 failed** (`926ms`) |
| Live HTTP Integration Suite | `RUN_LIVE_TESTS=1 RUN_LIVE_AI=1 RUN_LIVE_ACADEMIC=1 npm run test:integration` | **1 passed, 0 failed** (`71.9s`) |
| 5-Subject Academic Quality Benchmark | `node tests/benchmark-academic.mjs` | **5/5 subjects passed** |
| 10-Page Browser E2E + Contrast + Mobile Audit | `node qa/verify-10-pages.mjs` | **Blocked on re-run by transient Gemini 503** (previously passed `14/14` combinations, min contrast `5.3:1`) |

## 2. Unverified / External Blockers

- **Transient Gemini 503 on `qa/verify-10-pages.mjs` re-run**: Upstream Gemini API returned HTTP `503` during PDF processing in the final browser E2E re-run.
- **SMTP Email Delivery**: `/api/auth/forgot`, `/api/auth/verify`, `/api/security/email`, and `/api/reports/weekly/send` return `503` when `SMTP_HOST` / `MAIL_FROM` are not configured in `.env`.
- **Scanned-Image PDF OCR Execution**: `server/ocr.js` is implemented and wired into `/api/documents/:id/process`, but was not executed against a raster-only scanned PDF in automated tests.
- **Non-JavaScript Programming Execution**: Deterministic `node:vm` test-case execution supports JavaScript; other languages fall back to Gemini rubric grading.
