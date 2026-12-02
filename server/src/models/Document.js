import mongoose from 'mongoose';

const citationSchema = new mongoose.Schema(
  {
    id: String,
    documentId: String,
    page: Number,
    quote: String,
  },
  { _id: false }
);

const topicSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    unit: { type: String, default: 'General' },
    chapter: { type: String, default: 'Core Topics' },
    summary: { type: String, default: '' },
    evidence: [citationSchema],
  },
  { _id: false }
);

const chapterSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    topics: [topicSchema],
  },
  { _id: false }
);

const unitSchema = new mongoose.Schema(
  {
    unitNumber: { type: String, default: '01' },
    title: { type: String, required: true },
    chapters: [chapterSchema],
  },
  { _id: false }
);

const chunkSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    documentId: { type: String, required: true },
    page: { type: Number, required: true },
    text: { type: String, required: true },
    wordCount: { type: Number, default: 0 },
    embedding: { type: [Number], default: [] },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    name: { type: String, required: true, maxlength: 200 },
    kind: { type: String, enum: ['syllabus', 'notes'], required: true },
    pageCount: { type: Number, default: 0 },
    fileSize: { type: Number, default: 0 },
    contentHash: { type: String, default: '' },
    pages: [{ page: Number, text: String }],
    chunks: [chunkSchema],
    syllabusTree: [unitSchema],
    topics: [topicSchema],
    status: {
      type: String,
      enum: ['queued', 'processing', 'ready', 'failed'],
      default: 'queued',
    },
    progress: {
      stage: { type: String, default: 'queued' },
      percent: { type: Number, default: 0 },
      currentPage: { type: Number, default: 0 },
      totalPages: { type: Number, default: 0 },
      message: { type: String, default: 'Queued for PDF processing' },
    },
    error: { type: String, default: '' },
  },
  { timestamps: true, strict: true }
);

documentSchema.index({ owner: 1, subject: 1, kind: 1, status: 1 });

export const Document = mongoose.model('Document', documentSchema);
