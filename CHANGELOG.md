# Changelog

## [2.0.0] — MERN Production Replacement

### Added
- **10-Page Editorial Application**: Landing, Authentication, Dashboard, Study Library, Intelligent Document Reader, AI Tutor, Adaptive Assessments, Memory Heatmap, Study Planner, and Settings & Account Management.
- **Auth & Session Hardening**: `bcryptjs` (12 rounds), 15m JWT access cookies, 30d rotating refresh cookies with `previousHashes` reuse detection, password reset/email verification tokens (SMTP), individual & bulk session revocation, JSON export, and password-verified account deletion.
- **Document Intelligence & OCR**: GridFS PDF storage, SHA-256 deduplication, `pdfjs-dist` page-aware extraction, `tesseract.js` OCR fallback for scanned PDFs, structured chapter/topic/subtopic/prerequisite extraction, and `gemini-embedding-001` vector indexing cached in `EmbeddingCache`.
- **Intelligent Document Reader**: PDF.js canvas zoom/pagination, dark reading appearance filter, document-wide text search, bookmarks, persistent page notes, reading position persistence, focus mode, and 3-scope AI tutor queries (Document, Page, Selected Text).
- **Advanced AI Tutor**: Real SSE progress streaming with `AbortController` stop-generation and retry, conversation rename & deletion, Saved Explanations (`SavedExplanation`), embedded active recall questions (`practiceQuestion`), Mermaid diagrams (`securityLevel: 'strict'`), KaTeX equations, GFM tables, code blocks, and English/Hindi/Hinglish support.
- **Adaptive Assessments**: MCQ, True/False, Fill-in-the-blank, Short Answer, Descriptive, Application, Programming (isolated `node:vm` sandbox test runner), and Mixed assessments; server-side answer keys, source hint tracking, and adaptive difficulty scaling.
- **Memory & Planner Engines**: Deterministic mastery algorithm (`learning.js`) with recency decay, difficulty weighting, hint penalties, and retention estimate; dynamic prerequisite-aware study planner with weekly schedule, task rescheduling, missed-task recovery, and optional AI coach insights.
- **Profile & Reporting**: GridFS avatar image upload/retrieval/removal, 7-day weekly learning summary preview & optional SMTP digest, and in-app revision reminder preferences.

### Changed
- Replaced previous 8-page prototype with the 10-page MERN architecture while preserving `.git`, commit history, and existing Atlas user data via safe partial unique indexes.
- Added Vite lazy code-splitting across protected workspace pages and dynamic `mermaid` loading.
