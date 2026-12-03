# DoubtSetu 2.0 — Feature Completion Report

## Preserved 10-Page Architecture & 7-Item Sidebar
- **Sidebar**: Overview (`/dashboard`), My Materials (`/library`), AI Tutor (`/tutor`), Assessments (`/assessments`), Memory Heatmap (`/memory`), Study Planner (`/planner`), Settings (`/settings`).
- **Public & Reader Routes**: Landing (`/`), Authentication (`/auth`), Intelligent Document Reader (`/reader/:id`).

## Completed 2.0 Capabilities
- **My Materials**: `My PDFs` + `Saved resources` tabs; 3 primary actions per indexed PDF (`Read PDF`, `Ask AI`, `Study tools`); syllabus-outline vs study-material classification (`materialKind`).
- **Study Tools & Saved Resources**: Academic notes (with section editing), Flashcards (flip, `Missed`/`Difficult`/`Known` spaced repetition, due filter), Interactive Mind Maps (zoom/pan SVG + expandable tree + Ask AI), Exam preparation questions, Revision sheets, Saved AI explanations, text export & print/PDF.
- **Live PDF Chatbot**: Shared Socratic/Direct engine across Reader & AI Tutor, live SSE streaming with unverified draft preview, Stop/Retry, conversation search/rename/delete, KaTeX, strict Mermaid diagrams, inline active recall.
- **Assessments & Timed Mock Exams**: Practice sessions (`mcq`, `tf`, `msq`, `fill_blank`, `numeric`, `short`, `descriptive`, `application`, `programming` JS `node:vm` sandbox, `mixed`) + Timed Mock Examinations (server-enforced deadline, debounced autosave, mark for review, resume, grading & evidence sync).
- **Memory Heatmap & Study Planner**: Deterministic mastery (`score`, `accuracy`, `retention`, `hintRate`, `confidence`), prerequisite-aware & budget-constrained planner, missed-task rescheduling, weekly summary reports.
