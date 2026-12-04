# DoubtSetu — QA Report

## Automated Test Suite (`npm test`)
- **Command:** `node --test tests/unit.test.js tests/security.test.js tests/academic.test.js tests/academic-quality.test.js`
- **Result:** **94 passed, 0 failed, 0 skipped** (`921ms`)
  - `tests/academic-quality.test.js`: 56/56 passed (self-contained question guards, Hindi/Hinglish syllabus-lookup rejection, repetition & copy detection, substantive note validation, blind verifier)
  - `tests/academic.test.js`: 19/19 passed (topic coverage, citation resolution, exam/practice grading, streaming fragment rendering)
  - `tests/security.test.js`: 3/3 passed (programming sandbox, dangerous identifier blocking, infinite-loop VM timeout)
  - `tests/unit.test.js`: 16/16 passed (Bayesian mastery, SM-2 retention decay, adaptive planner, chunk extraction & hybrid retrieval)

## Production Build (`npm run build`)
- Executed via Vite (`vite build`) on the active Chalk/Carbon/Vermilion frontend.
