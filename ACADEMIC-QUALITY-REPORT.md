# DoubtSetu 2.0 — Academic Quality Benchmark Report

Executed live via `node tests/benchmark-academic.mjs` against `gemini-3.1-flash-lite` using verified reference excerpts and answer keys across 5 academic subjects.

## Measured Results

| Subject | Tutor Grounded | Tutor Citations Valid | MCQ Generated (4 distinct) | MCQ Citations Valid | Correct Key Score | Distractor Score |
|---|---|---|---|---|---|---|
| Database Management Systems | Yes | Yes | Yes | Yes | 1.0 | 0.0 |
| Java Programming | Yes | Yes | Yes | Yes | 1.0 | 0.0 |
| Operating Systems | Yes | Yes | Yes | Yes | 1.0 | 0.0 |
| Computer Networks | Yes | Yes | Yes | Yes | 1.0 | 0.0 |
| Mathematics | Yes | Yes | Yes | Yes | 1.0 | 0.0 |

## Scope & Limitations

- This benchmark validates grounding, citation resolution, option distinctness, and deterministic objective grading across 5 representative single-chunk excerpts.
- It does not claim universal 100% accuracy across arbitrary multi-chapter textbooks; independent AI review and blind solver verification reduce but do not eliminate generation errors.
