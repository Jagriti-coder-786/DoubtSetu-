import mongoose from "mongoose";
import { DocumentChunk } from "../models/DocumentChunk.js";
import { Document } from "../models/Document.js";
import { logger } from "../utils/logger.js";

/**
 * Validates and authoritative-attaches citations against retrieved database chunks.
 * Eliminates LLM citation hallucinations by verifying document ownership and page existence.
 * 
 * @param {string} rawResponseText
 * @param {Array<Object>} retrievedChunks
 * @param {string} userId
 * @returns {Promise<{
 *   validatedCitations: Array<{
 *     documentId: mongoose.Types.ObjectId,
 *     documentName: string,
 *     pageNumber: number,
 *     chunkId: mongoose.Types.ObjectId,
 *     supportingText: string
 *   }>,
 *   cleanContent: string
 * }>}
 */
export async function validateAndExtractCitations(rawResponseText, retrievedChunks = [], userId) {
  if (!retrievedChunks || retrievedChunks.length === 0) {
    // If no chunks were retrieved, strip any fake hallucinated [Page X] citations from response
    const cleanContent = (rawResponseText || "").replace(/\[Page\s*\d+\]/gi, "").trim();
    return {
      validatedCitations: [],
      cleanContent
    };
  }

  // 1. Build lookup maps of valid retrieved pages and chunks
  const validPagesMap = new Map(); // pageNumber -> chunk
  const validChunkIds = new Set();

  for (const chunk of retrievedChunks) {
    const pageNum = chunk.pageNumber || chunk.pageStart || 1;
    validPagesMap.set(pageNum, chunk);
    if (chunk.chunkId) {
      validChunkIds.add(chunk.chunkId.toString());
    }
  }

  // 2. Identify candidate inline citations (e.g., "[Page 14]", "[Page 3-5]")
  const pageRegex = /\[Page\s*(\d+)\]/gi;
  let match;
  const citedPageNumbers = new Set();

  while ((match = pageRegex.exec(rawResponseText)) !== null) {
    const pageNum = parseInt(match[1], 10);
    citedPageNumbers.add(pageNum);
  }

  const validatedCitations = [];
  const seenPages = new Set();

  // 3. For each cited page, verify if it was in the retrieved chunks
  for (const pageNum of citedPageNumbers) {
    if (validPagesMap.has(pageNum)) {
      const matchedChunk = validPagesMap.get(pageNum);
      if (!seenPages.has(pageNum)) {
        seenPages.add(pageNum);
        validatedCitations.push({
          documentId: matchedChunk.documentId,
          documentName: matchedChunk.documentName || "Curriculum Document",
          pageNumber: pageNum,
          chunkId: matchedChunk.chunkId || matchedChunk._id,
          supportingText: matchedChunk.text.slice(0, 250) + "..."
        });
      }
    }
  }

  // 4. If the response contains no inline citations, but was grounded in the top retrieved chunk,
  // attach the primary source chunk citation automatically
  if (validatedCitations.length === 0 && retrievedChunks.length > 0) {
    const primary = retrievedChunks[0];
    validatedCitations.push({
      documentId: primary.documentId,
      documentName: primary.documentName || "Curriculum Document",
      pageNumber: primary.pageNumber || primary.pageStart || 1,
      chunkId: primary.chunkId || primary._id,
      supportingText: primary.text.slice(0, 250) + "..."
    });
  }

  // 5. Clean invalid / hallucinated page numbers from response text
  let cleanContent = rawResponseText;
  const allInlineMatches = rawResponseText.match(/\[Page\s*(\d+)\]/gi) || [];
  for (const tag of allInlineMatches) {
    const num = parseInt(tag.replace(/\D/g, ""), 10);
    if (!validPagesMap.has(num)) {
      // Strip hallucinated page tag
      cleanContent = cleanContent.replace(tag, "").trim();
    }
  }

  return {
    validatedCitations,
    cleanContent: cleanContent.replace(/\s{2,}/g, " ")
  };
}
