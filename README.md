
# DoubtSetu — Make it click.

An original, source-grounded academic learning platform engineered with **Chalk, Carbon & Vermilion** editorial typography, React 19, Vite, Tailwind CSS, Framer Motion, GSAP, Express, MongoDB Atlas, and Google Gemini (`gemini-3.1-flash-lite` + `gemini-embedding-001`).

## Architecture Overview

```
DoubtSetu/
├── client/                     # React + Vite + Tailwind CSS + Framer Motion + GSAP
│   ├── src/
│   │   ├── components/         # BrandMark, KineticDiagram, LearningLoopDiagram, PdfSourceViewer, WorkspaceShell
│   │   ├── context/            # AppContext (auth, theme, live polling, sample workspace)
│   │   ├── lib/                # API fetch client & illustrative sample data
│   │   ├── pages/              # Exactly 8 screens (Landing, Auth, Dashboard, Library, Study, Recall, Memory, Settings)
│   │   └── styles/             # Chalk & Carbon WCAG AA tokens + editorial CSS
├── server/                     # Node.js 22+ / Express 5 REST API
│   ├── src/
│   │   ├── config/             # Environment validation & MongoDB Atlas connection/transactions
│   │   ├── middleware/         # JWT + MongoDB-revocable cookie auth, Helmet, CORS, rate limiters
│   │   ├── models/             # User, Token, Document, DocumentFile, EmbeddingCache, Session, Recall, Mastery, PlannerTask
│   │   ├── routes/             # auth, documents, study, recall, mastery & planner
│   │   └── services/
│   │       ├── learning.js     # Pure deterministic engine (BM25 + cosine hybrid retrieval, stage gate, 4-factor mastery, planner)
│   │       ├── pdf.js          # Page-aware pdfjs-dist extraction (up to 80 pages / 8 MB)
│   │       ├── gemini.js       # Prompt-injection-hardened Gemini JSON generation & cached embeddings
│   │       ├── retrieval.js    # Strict syllabus-scoped hybrid retrieval
│   │       └── documentProcessor.js # Asynchronous PDF processing worker with stage progress
└── qa/                         # Playwright visual, WCAG AA contrast & responsive audit scripts
```

## Eight Essential Screens

1. **Cinematic Landing Page (`/`)** — Chalk/Carbon editorial hero, GSAP kinetic artwork (`FIG. 01 / THE CONNECTION`), interactive student records anomaly demo, and interactive Learning Loop concept diagram.
2. **Combined Login / Signup (`/auth`)** — Split Carbon/Chalk authentication with scrypt password hashing, revocable HTTP-only signed JWT session cookies, and optional sample workspace access.
3. **Personal Learning Dashboard (`/dashboard`)** — Active study session resumption, overall mastery SVG gauge, study streak & time tracking, and today's revision agenda.
4. **Study Library (`/library`)** — Asynchronous PDF upload with real-time progress tracking, Digital Bookshelf (`VOL. 01..`), hierarchical Syllabus Atlas (Units → Chapters → Topics), and document management.
5. **Socratic Study Room (`/study`)** — Backend-enforced 3-stage Socratic workflow (`Hint → Explanation → Answer`), student attempt evaluation with misconception detection, verbatim citations, and Integrated Source Reader (`pdfjs-dist` page canvas + highlighted text).
6. **Active Recall (`/recall`)** — Source-grounded conceptual assessments, duplicate-submission protection, explanatory feedback, clickable citations, and immediate mastery updates.
7. **Memory Heatmap & Personalized Learning Planner (`/memory`)** — Interactive Concept Atlas matrix across subjects, 4-factor mastery inspector, and daily time-budgeted revision checklist persisted to MongoDB.
8. **Profile & Settings (`/settings`)** — Display name, daily study target (`15–90` min), Chalk/Carbon theme, Reduce Motion accessibility preference, password update, and session sign-out.

## Deterministic Algorithms & Grounding

- **Hybrid Retrieval (`server/src/services/learning.js`)**: Combines BM25 lexical scoring (IDF-weighted, exact-phrase boosted) with `gemini-embedding-001` cosine similarity using Reciprocal Rank Fusion (RRF) and a strict evidence-sufficiency gate.
- **Embedding Caching (`EmbeddingCache`)**: Normalizes chunk/query text and caches embedding vectors by SHA-256 hash + model + dimensions in MongoDB.
- **Citation Provenance (`checkedEvidence`)**: Every Gemini citation is checked against the exact supplied chunk ID and verified as a verbatim substring of the source page before reaching the client.
- **Backend Socratic State Machine (`nextStage`)**: Strictly gates stage transitions (`0 → 1 → 2`), preventing premature answer disclosure and validating meaningful student reasoning (`8–2000` characters, >= 2 words).
- **4-Factor Mastery & Spaced Repetition (`mastery`)**:
  - Weighted observation: `0.45 * accuracy + 0.25 * independence + 0.15 * hintControl + 0.15 * delayedRecall` (automatically renormalized when `delayedRecall` is not yet applicable).
  - Exponential moving smoothing: `0.70 * previous + 0.30 * observation`.
  - Spaced intervals: `<40` → `0d` (due today), `40–59` → `1d`, `60–79` → `3d`, `80–89` → `7d`, `90+` → `14d`.

## Local Setup (Windows PowerShell / Unix)

Requires Node.js `>=22`, npm, a MongoDB Atlas (or local MongoDB) URI, and a Google Gemini API key.

```powershell
npm install
Copy-Item server/.env.example server/.env
# Edit server/.env with MONGODB_URI, GEMINI_API_KEY, JWT_ACCESS_SECRET, COOKIE_SECRET
npm run dev
```

- Frontend dev server: `http://localhost:5173` (proxies `/api` to `http://localhost:4000`)
- Production build & unified server:
  ```powershell
  npm run build
  npm start
  ```

## Testing & QA

```powershell
# Pure unit & PDF security tests
npm run test:unit

# Full API integration test (requires server/.env with MongoDB + Gemini)
npm run test:integration

# Run all backend tests
npm test
```

Playwright visual, contrast, and responsive verification (`qa/e2e-verify.py`) captures all 8 pages in both Light and Dark themes across Desktop (`1280x900`), Tablet (`768x1024`), and Mobile (`390x844`), verifying computed WCAG AA contrast ratios and zero horizontal overflow.

## Deployment (Vercel + Render)

- **Backend (Render)**: Configured via `render.yaml` (`npm install`, `npm start`, health check `/api/health`). Set `MONGODB_URI`, `GEMINI_API_KEY`, `APP_ORIGIN` (your Vercel URL), `JWT_ACCESS_SECRET`, and `COOKIE_SECRET` in Render environment variables.
- **Frontend (Vercel)**: Configured via `vercel.json` (`npm run build`, output `client/dist`, `/api/*` rewrite pointing to your Render backend URL so session cookies stay same-origin over HTTPS).
