import { Document } from '../models/Document.js';
import { extractPDF } from './pdf.js';
import { chunkPages, normalize } from './learning.js';
import { embedTexts, extractSyllabusStructure } from './gemini.js';

const activeJobs = new Set();

async function updateProgress(documentId, progress, extra = {}) {
  await Document.findByIdAndUpdate(documentId, {
    $set: { progress, ...extra },
  }).catch(() => {});
}

function mergeSyllabusTrees(existingUnits, newUnits) {
  const map = new Map(existingUnits.map((u) => [normalize(u.title), u]));
  for (const u of newUnits) {
    const key = normalize(u.title);
    if (!map.has(key)) {
      map.set(key, u);
    } else {
      const target = map.get(key);
      for (const ch of u.chapters) {
        const existingCh = target.chapters.find((c) => normalize(c.title) === normalize(ch.title));
        if (!existingCh) {
          target.chapters.push(ch);
        } else {
          for (const t of ch.topics) {
            if (!existingCh.topics.some((x) => normalize(x.name) === normalize(t.name))) {
              existingCh.topics.push(t);
            }
          }
        }
      }
    }
  }
  return [...map.values()];
}

export async function processDocumentJob(documentId, buffer) {
  const idStr = String(documentId);
  if (activeJobs.has(idStr)) return;
  activeJobs.add(idStr);

  try {
    const doc = await Document.findById(documentId);
    if (!doc) return;

    await updateProgress(
      documentId,
      {
        stage: 'parsing_pdf',
        percent: 10,
        currentPage: 0,
        totalPages: 0,
        message: 'Extracting text page-by-page from PDF...',
      },
      { status: 'processing', error: '' }
    );

    let lastReportedPct = 10;
    const { pages, pageCount } = await extractPDF(buffer, async (currentPage, totalPages) => {
      const pct = 10 + Math.round((currentPage / Math.max(1, totalPages)) * 30);
      if (pct - lastReportedPct >= 8 || currentPage === totalPages) {
        lastReportedPct = pct;
        await updateProgress(documentId, {
          stage: 'parsing_pdf',
          percent: pct,
          currentPage,
          totalPages,
          message: `Reading page ${currentPage} of ${totalPages}...`,
        });
      }
    });

    await updateProgress(documentId, {
      stage: 'chunking',
      percent: 45,
      currentPage: pageCount,
      totalPages: pageCount,
      message: 'Indexing page-aware chunks...',
    });

    const rawChunks = chunkPages(pages, idStr);
    let chunks = rawChunks.map((c) => ({ ...c, embedding: [] }));

    if (doc.kind === 'notes') {
      await updateProgress(documentId, {
        stage: 'embedding',
        percent: 55,
        currentPage: pageCount,
        totalPages: pageCount,
        message: `Generating semantic embeddings for ${rawChunks.length} segments...`,
      });

      const vectors = await embedTexts(
        rawChunks.map((c) => c.text),
        { taskType: 'RETRIEVAL_DOCUMENT' }
      );
      chunks = rawChunks.map((c, idx) => ({
        ...c,
        embedding: vectors[idx] || [],
      }));
    }

    let syllabusTree = [];
    let topics = [];

    if (doc.kind === 'syllabus') {
      const batchSize = 10;
      const totalBatches = Math.max(1, Math.ceil(chunks.length / batchSize));
      const seenNames = new Set();

      for (let i = 0; i < chunks.length; i += batchSize) {
        const batchNum = Math.floor(i / batchSize) + 1;
        const pct = 75 + Math.round((batchNum / totalBatches) * 20);
        await updateProgress(documentId, {
          stage: 'extracting_syllabus',
          percent: pct,
          currentPage: pageCount,
          totalPages: pageCount,
          message: `Extracting syllabus units & topics (batch ${batchNum}/${totalBatches})...`,
        });

        const extracted = await extractSyllabusStructure(chunks.slice(i, i + batchSize));
        syllabusTree = mergeSyllabusTrees(syllabusTree, extracted.units);
        for (const t of extracted.topics) {
          if (!seenNames.has(normalize(t.name))) {
            seenNames.add(normalize(t.name));
            topics.push(t);
          }
        }
      }

      if (!topics.length) {
        throw Object.assign(
          new Error('No explicit syllabus topics could be verified from this PDF.'),
          { status: 422 }
        );
      }
    }

    await Document.findByIdAndUpdate(documentId, {
      $set: {
        pageCount,
        pages,
        chunks,
        syllabusTree,
        topics,
        status: 'ready',
        error: '',
        progress: {
          stage: 'ready',
          percent: 100,
          currentPage: pageCount,
          totalPages: pageCount,
          message:
            doc.kind === 'syllabus'
              ? `Ready · ${topics.length} verified topics extracted across ${pageCount} pages.`
              : `Ready · ${chunks.length} searchable segments indexed across ${pageCount} pages.`,
        },
      },
    });
  } catch (err) {
    await Document.findByIdAndUpdate(documentId, {
      $set: {
        status: 'failed',
        error: err.message || 'PDF processing failed.',
        progress: {
          stage: 'failed',
          percent: 100,
          currentPage: 0,
          totalPages: 0,
          message: err.message || 'PDF processing failed.',
        },
      },
    }).catch(() => {});
  } finally {
    activeJobs.delete(idStr);
  }
}

export function enqueueDocumentProcessing(documentId, buffer) {
  // Schedule async execution right after HTTP 202 response is flushed
  setImmediate(() => {
    processDocumentJob(documentId, buffer).catch((err) => {
      console.error('Document job unhandled error:', err);
    });
  });
}
