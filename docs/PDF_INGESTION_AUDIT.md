# DoubtSetu — PDF Ingestion Audit

- **Pipeline:** PDF Upload → Signature Validation → Text Extraction (`pdf-parse`) → Tesseract OCR Fallback (if low text density) → Syllabus Extraction (`gemini-3.8-flash`) → Chunking → 768-d Embeddings (`gemini-embedding-001`) → MongoDB Storage.
- **Fix:** Switched syllabus extraction from `gemini-pro-latest` (429 quota=0) to `gemini-3.8-flash`.
- **Verification:** `tests/document.test.js` (16/16 passed).
