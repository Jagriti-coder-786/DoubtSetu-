# DoubtSetu — QuizSet `topicId` Validation Root Cause Report

## 1. Exact Root Cause
- `QuizSet` (`server/src/models/QuizSet.js`) strictly requires `subjectId` and `topicId` (`required: true`) to link every quiz to a curriculum topic for Bayesian mastery and SM-2 spaced repetition.
- In `server/src/services/quizService.js`, when `subjectId` or `topicId` was not provided in the request (such as from `QuizCenterPage.jsx`, which only sends `title`, `difficulty`, `mode`, `count`), `createQuiz` attempted `Subject.findOne({ userId })` and `Topic.findOne({ userId, subjectId })`.
- If the student had uploaded PDFs whose syllabus extraction had not yet created a `Subject`/`Topic` record, `resolvedSubjectId` and `resolvedTopicId` remained `undefined`, causing `QuizSet.create(...)` to fail with:
  `QuizSet validation failed: topicId: Path 'topicId' is required.`

## 2. Files Inspected & Modified
- **`server/src/models/QuizSet.js`**: Preserved `required: true` on `subjectId` and `topicId` (no schema bypass).
- **`server/src/services/quizService.js`**: Updated `createQuiz` to find-or-create a real, user-owned `Subject` (`"General Curriculum"`) and `Topic` (`title` or `"Core Concepts"`) in MongoDB when none exist yet for the student, ensuring every `QuizSet` has valid, persistent `subjectId` and `topicId` references.

## 3. Tests Executed & Results
- **Automated Backend Suite (`npm --prefix server test`):** `8/8` test files passed, `79/79` tests passed (including `tests/phase5.test.js` 19/19 for quiz generation, submission, mastery, and spaced repetition).
