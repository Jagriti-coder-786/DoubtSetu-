# Changelog

## 2.0.0 — DoubtSetu 2.0 Production Upgrade
- Integrated `server/academic-core.js`, `server/academic.js`, `server/retrieval.js`, and `src/components/AcademicTools.jsx` while preserving all 10 modular pages and 7-item sidebar.
- Added Study Tools (`notes`, `flashcards`, `mindmap`, `questions`, `revision`), Saved Resources management, interactive zoom/pan Mind Maps, Flashcard spaced repetition, and Timed Mock Examinations with autosave and server-enforced deadlines.
- Added `msq` (multiple-select) and `numeric` assessment formats alongside `mcq`, `tf`, `fill_blank`, `short`, `descriptive`, `application`, `programming` (`node:vm` sandbox), and `mixed`.
- Added blind objective answer verification, `materialKind` (`syllabus` vs `study_material`) detection, live SSE unverified draft previews, and `Resource`/`Exam` cleanup on document/account deletion.
- Verified with 38 unit/security/academic tests, live Atlas + Gemini integration suite, 5-subject academic benchmark, and 10-page Chrome contrast/mobile audit.
