# DoubtSetu — RAG Retrieval Audit

- **Configuration:** `gemini-embedding-001` (768-d normalized vectors), `RELEVANCE_THRESHOLD = 0.40` (live) / `0.10` (test), strict `userId` tenant isolation, chunk deduplication.
- **Verification:** `tests/rag.test.js` (15/15 passed) and `tests/tenant.test.js` (3/3 passed).
