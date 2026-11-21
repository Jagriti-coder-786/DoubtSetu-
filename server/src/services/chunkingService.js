/**
 * Semantic & Hierarchy-Aware Document Chunking Service
 * 
 * Target size: ~600 tokens (~2400 characters)
 * Overlap: ~100 tokens (~400 characters)
 * Preserves page start/end ranges and contextual section headings.
 */

const TARGET_CHUNK_CHARS = 2400; // ~600 tokens at ~4 chars/token
const OVERLAP_CHARS = 400;       // ~100 tokens
const MIN_CHUNK_CHARS = 50;

/**
 * Estimates token count from a text string.
 * Standard heuristic: 1 token ~= 4 characters for English / technical text.
 * 
 * @param {string} text
 * @returns {number}
 */
export function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.trim().length / 4);
}

/**
 * Splits text into paragraphs while preserving structure.
 * 
 * @param {string} text
 * @returns {string[]}
 */
function splitIntoParagraphs(text) {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Splits document pages into semantic chunks with overlap and page metadata.
 * 
 * @param {Array<{ pageNumber: number, text: string, headings?: string[] }>} pages
 * @returns {Array<{
 *   chunkIndex: number,
 *   text: string,
 *   tokenCount: number,
 *   pageStart: number,
 *   pageEnd: number,
 *   pageNumber: number,
 *   heading: string,
 *   metadata: Object
 * }>}
 */
export function chunkDocumentPages(pages) {
  if (!pages || pages.length === 0) {
    return [];
  }

  const chunks = [];
  let currentBuffer = "";
  let currentStartPage = pages[0]?.pageNumber || 1;
  let currentEndPage = pages[0]?.pageNumber || 1;
  let currentHeading = "";
  let chunkHeading = "";
  let chunkIndex = 0;

  for (const page of pages) {
    const pageNum = page.pageNumber;
    const pageText = page.text || "";
    if (!pageText.trim()) continue;

    // If page has headings, capture the first one
    if (page.headings && page.headings.length > 0) {
      currentHeading = page.headings[0];
      if (!chunkHeading) {
        chunkHeading = currentHeading;
      }
    }

    const paragraphs = splitIntoParagraphs(pageText);

    for (const paragraph of paragraphs) {
      // Check if paragraph itself is a heading
      if (
        paragraph.length < 100 &&
        (/^(unit|chapter|module|section|part|lesson)\s+/i.test(paragraph) ||
          /^#{1,3}\s+/.test(paragraph))
      ) {
        currentHeading = paragraph.replace(/^#{1,3}\s+/, "").trim();
        if (!chunkHeading) {
          chunkHeading = currentHeading;
        }
      }

      if ((currentBuffer.length + paragraph.length) > TARGET_CHUNK_CHARS && currentBuffer.length >= MIN_CHUNK_CHARS) {
        // Emit current chunk
        const trimmedChunk = currentBuffer.trim();
        chunks.push({
          chunkIndex,
          text: trimmedChunk,
          tokenCount: estimateTokens(trimmedChunk),
          pageStart: currentStartPage,
          pageEnd: currentEndPage,
          pageNumber: currentStartPage,
          heading: chunkHeading || currentHeading || "General Content",
          metadata: {
            estimatedTokens: String(estimateTokens(trimmedChunk)),
            charCount: String(trimmedChunk.length)
          }
        });
        chunkIndex++;

        // Calculate overlap from end of currentBuffer
        const overlapStart = Math.max(0, currentBuffer.length - OVERLAP_CHARS);
        const overlapSlice = currentBuffer.slice(overlapStart);

        currentBuffer = `${overlapSlice}\n\n${paragraph}`;
        currentStartPage = currentEndPage; // starts from the page where overlap occurred
        currentEndPage = pageNum;
        chunkHeading = currentHeading;
      } else {
        if (currentBuffer.length === 0) {
          currentStartPage = pageNum;
          chunkHeading = currentHeading;
        }
        currentBuffer = currentBuffer.length > 0 ? `${currentBuffer}\n\n${paragraph}` : paragraph;
        currentEndPage = pageNum;
      }
    }
  }

  // Emit remaining content
  if (currentBuffer.trim().length >= MIN_CHUNK_CHARS) {
    const trimmedChunk = currentBuffer.trim();
    chunks.push({
      chunkIndex,
      text: trimmedChunk,
      tokenCount: estimateTokens(trimmedChunk),
      pageStart: currentStartPage,
      pageEnd: currentEndPage,
      pageNumber: currentStartPage,
      heading: chunkHeading || currentHeading || "General Content",
      metadata: {
        estimatedTokens: String(estimateTokens(trimmedChunk)),
        charCount: String(trimmedChunk.length)
      }
    });
  }

  return chunks;
}
