import { Router } from 'express';
import { createHash } from 'node:crypto';
import multer from 'multer';
import { Document } from '../models/Document.js';
import { DocumentFile } from '../models/DocumentFile.js';
import { requireAuth } from '../middleware/auth.js';
import { fail, str } from '../middleware/security.js';
import { enqueueDocumentProcessing } from '../services/documentProcessor.js';

export const documentsRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 4 },
});

documentsRouter.post('/documents', requireAuth, upload.single('pdf'), async (req, res) => {
  if (!req.file) throw fail(400, 'Choose a PDF file.');
  if (req.file.buffer.subarray(0, 5).toString() !== '%PDF-') {
    throw fail(400, 'Uploaded file is not a valid PDF document.');
  }

  const subject = str(req.body.subject, 120, 1);
  const kind = req.body.kind === 'syllabus' ? 'syllabus' : 'notes';
  const contentHash = createHash('sha256').update(req.file.buffer).digest('hex');

  const doc = await Document.create({
    owner: req.user._id,
    subject,
    name: req.file.originalname.slice(0, 200),
    kind,
    fileSize: req.file.size,
    contentHash,
    status: 'queued',
    progress: {
      stage: 'queued',
      percent: 5,
      currentPage: 0,
      totalPages: 0,
      message: 'Queued for background PDF extraction...',
    },
  });

  await DocumentFile.create({
    owner: req.user._id,
    documentId: doc._id,
    mimeType: 'application/pdf',
    data: req.file.buffer,
  });

  enqueueDocumentProcessing(doc._id, req.file.buffer);

  res.status(202).json({
    _id: doc._id,
    id: doc.id,
    subject: doc.subject,
    name: doc.name,
    kind: doc.kind,
    status: doc.status,
    progress: doc.progress,
    topics: [],
    syllabusTree: [],
  });
});

documentsRouter.get('/documents', requireAuth, async (req, res) => {
  const docs = await Document.find({ owner: req.user._id })
    .select('-pages -chunks')
    .sort({ createdAt: -1 })
    .lean();
  res.json(docs);
});

documentsRouter.get('/documents/:id/status', requireAuth, async (req, res) => {
  const doc = await Document.findOne({ _id: req.params.id, owner: req.user._id })
    .select('subject name kind status progress error topics syllabusTree pageCount')
    .lean();
  if (!doc) throw fail(404, 'Document not found');
  res.json(doc);
});

documentsRouter.get('/documents/:id/pages/:page', requireAuth, async (req, res) => {
  const pageNum = Number(req.params.page);
  if (!Number.isInteger(pageNum) || pageNum < 1) {
    throw fail(400, 'Invalid page number');
  }
  const doc = await Document.findOne({ _id: req.params.id, owner: req.user._id }).lean();
  const page = doc?.pages?.find((p) => p.page === pageNum);
  if (!page) throw fail(404, 'Page not found');
  res.json({
    documentId: String(doc._id),
    name: doc.name,
    subject: doc.subject,
    page: page.page,
    totalPages: doc.pageCount || doc.pages.length,
    text: page.text,
  });
});

documentsRouter.get('/documents/:id/file', requireAuth, async (req, res) => {
  const file = await DocumentFile.findOne({
    documentId: req.params.id,
    owner: req.user._id,
  });
  if (!file) throw fail(404, 'Original PDF file not found');
  res.setHeader('Content-Type', file.mimeType || 'application/pdf');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.send(file.data);
});

documentsRouter.delete('/documents/:id', requireAuth, async (req, res) => {
  const doc = await Document.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!doc) throw fail(404, 'Document not found');
  await DocumentFile.deleteOne({ documentId: doc._id, owner: req.user._id });
  res.json({ ok: true });
});
