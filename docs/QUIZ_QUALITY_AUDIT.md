# DoubtSetu — Quiz Quality Audit

- **Fixes:**
  - `questionGeneratorService.js`: Capped retrieval to `12` chunks and prompt context to `8` chunks (`1200` chars max), added safe timing logs (`Retrieval`, `Gemini`, `Parse`).
  - `quizService.js`: Auto-resolves/creates user-owned `Subject` and `Topic` (`title` field) so `QuizSet` saves with valid `subjectId` and `topicId`.
  - `QuizCenterPage.jsx`: Replaced `alert()` with inline `genError` banner and `timeout: 60000`.
- **Verification:** `tests/phase5.test.js` (19/19 passed).
