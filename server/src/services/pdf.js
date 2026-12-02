import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export async function extractPDF(buffer, onProgress = null) {
  if (!Buffer.isBuffer(buffer) || buffer.subarray(0, 5).toString() !== '%PDF-') {
    throw Object.assign(new Error('A valid PDF file is required.'), { status: 400 });
  }

  const task = getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    stopAtErrors: true,
    useSystemFonts: true,
  });

  try {
    const doc = await task.promise;
    if (doc.numPages > 80) {
      throw Object.assign(new Error('This build supports PDFs up to 80 pages.'), { status: 413 });
    }

    const pages = [];
    for (let page = 1; page <= doc.numPages; page++) {
      const p = await doc.getPage(page);
      const content = await p.getTextContent();
      const text = content.items
        .map((x) => x.str || '')
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      pages.push({ page, text });
      p.cleanup();

      if (onProgress) {
        await onProgress(page, doc.numPages);
      }
    }

    const totalChars = pages.reduce((n, p) => n + p.text.length, 0);
    if (totalChars < 40) {
      throw Object.assign(
        new Error('No usable text found. Scanned image-only PDFs need OCR.'),
        { status: 422 }
      );
    }

    return { pages, pageCount: doc.numPages };
  } finally {
    await task.destroy();
  }
}
