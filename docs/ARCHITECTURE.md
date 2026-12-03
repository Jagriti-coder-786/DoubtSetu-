# DoubtSetu Architecture

## System Overview

DoubtSetu is a unified single-origin MERN application:

- **Client (`src/`)**: React 19 + React Router 7 + Framer Motion + KaTeX + Mermaid + PDF.js (`pdfjs-dist`), built with Vite 6 (`dist/`). All workspace pages are lazy-loaded via `React.lazy` and `Suspense` for fast initial load.
- **Server (`server/`)**: Node.js 22+ & Express 5 serving `/api/*` and the compiled SPA (`dist/index.html`) in production.
- **Database (MongoDB Atlas + GridFS)**:
  - GridFS buckets: `pdfs` (uploaded academic PDFs up to 20 MB) and `avatars` (user profile pictures up to 1 MB).
  - Collections: `users`, `sessions`, `tokens`, `documents`, `chunks`, `embeddingcaches`, `chats`, `savedexplanations`, `quizzes`, `attempts`, `plans`.
  - Partial unique indexes (`partialFilterExpression`) protect existing MongoDB Atlas records across schema upgrades.

## Document Ingestion Pipeline

1. **Upload & Deduplicate (`POST /api/documents`)**: Validates `%PDF-` magic header, computes SHA-256 hash, checks duplicate per user, streams binary to GridFS.
2. **Text & OCR Extraction (`POST /api/documents/:id/process`)**: Extracts text per page via `pdfjs-dist`. Pages with `< 20` characters trigger pure-JS embedded raster extraction + `tesseract.js` OCR (`server/ocr.js`).
3. **Syllabus Structuring (`server/ai.js`)**: Sends bounded page excerpts to Gemini (`gemini-3.1-flash-lite` with automatic model fallback) to extract subject, chapters, topics, subtopics, and prerequisites validated against page bounds.
4. **Hybrid Indexing (`server/learning.js` + `EmbeddingCache`)**: Splits pages into overlapping 1400-char chunks, generates 768-dim `gemini-embedding-001` vectors cached by normalized text hash in MongoDB `embeddingcaches`, and stores chunks for hybrid retrieval.

## Grounded AI & Assessment Pipelines

- **Hybrid Retrieval**: Combines normalized TF/log-length lexical score (`45%`) with cosine similarity (`55%`) when query/chunk embeddings are available.
- **Streaming SSE Tutor**: Streams upstream Gemini progress (`retrieved` chunk count and character progress) to the browser via Server-Sent Events, wired to `AbortController` for user-triggered cancellation, and emits the result only after strict Zod schema and `validateCitations` checks succeed.
- **Assessment Sandbox**: Deterministic grading for MCQ/TF/Fill-in-the-blank, `node:vm` isolated test-case execution for JavaScript programming questions (`server/sandbox.js`), and source-grounded rubric grading for short/descriptive/application responses.
