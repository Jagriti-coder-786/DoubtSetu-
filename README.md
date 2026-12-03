# DoubtSetu — Learn it. Remember it.

A production-ready, document-grounded MERN learning workspace built with React 19, Vite, Framer Motion, KaTeX, Mermaid, PDF.js, Node.js, Express 5, MongoDB Atlas + GridFS, Tesseract.js OCR, and Google Gemini (`gemini-3.1-flash-lite` + `gemini-embedding-001`).

## Features & 10 Application Routes

| Page | Route | Capabilities |
|---|---|---|
| Cinematic Landing | `/` | Editorial Chalk/Carbon/Vermilion identity, orbital loop, interactive Socratic lesson demo |
| Authentication | `/auth` | Registration, login, rotating refresh tokens with reuse detection, password recovery & email verification |
| Student Dashboard | `/dashboard` | Live materials, overall mastery, due revisions, today's focus, 28-day recall activity |
| Study Library | `/library` | Drag-and-drop multi-PDF upload, SHA-256 deduplication, PDF/OCR processing, search/filter/sort, grid/list |
| Intelligent Document Reader | `/reader/:id` | PDF.js canvas rendering, zoom, dark reading filter, search, bookmarks, notes, focus mode, 3-scope AI tutor |
| AI Tutor | `/tutor` | Multi-source hybrid RAG, real SSE streaming, stop/retry generation, conversation rename/delete, saved explanations, embedded recall, Mermaid/KaTeX/GFM tables/code, English/Hindi/Hinglish |
| Adaptive Assessments | `/assessments` | MCQ, True/False, Fill-in-the-blank, Short, Descriptive, Application, Programming (`node:vm` sandbox), Mixed; adaptive difficulty & source hint tracking |
| Memory Heatmap | `/memory` | Deterministic mastery with recency decay, difficulty weighting, hint penalties, retention estimate, history bars & AI coach insights |
| Study Planner | `/planner` | Budget-constrained & prerequisite-aware scheduling, weekly grid, task completion, rescheduling & missed-task recovery |
| Settings & Account | `/settings` | GridFS profile photo upload, learning/appearance/motion prefs, weekly summary preview/email, active session revocation, JSON export & password-verified account deletion |

## Local Development

Requires **Node.js >= 22.13**, a **MongoDB Atlas** (or local MongoDB) URI, and a **Google Gemini API key**.

```powershell
npm install
Copy-Item .env.example .env
# Edit .env with MONGODB_URI, JWT_SECRET (>=32 chars), GEMINI_API_KEY, GEMINI_MODEL=gemini-3.1-flash-lite
npm run dev
```

- Frontend dev server: `http://localhost:5173` (proxies `/api` to `http://localhost:4000`)
- Production build & unified single-origin server:
  ```powershell
  npm run build
  npm start
  ```

## Verification & Documentation

- `npm run check` — Syntax verification across server, client API, Vite config, and test files
- `npm test` — Deterministic learning engine & programming sandbox unit/security tests
- `RUN_LIVE_TESTS=1 RUN_LIVE_AI=1 npm run test:integration` — Live HTTP integration suite against MongoDB + Gemini
- `node qa/verify-10-pages.mjs` — Headless Chrome 10-page E2E, WCAG AA contrast, mobile overflow & screenshot audit

See:
- [`QA-REPORT.md`](QA-REPORT.md)
- [`SECURITY-REPORT.md`](SECURITY-REPORT.md)
- [`CHANGELOG.md`](CHANGELOG.md)
- [`docs/API.md`](docs/API.md)
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- [`docs/LEARNING-ALGORITHM.md`](docs/LEARNING-ALGORITHM.md)
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
