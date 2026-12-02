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

const questionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    options: { type: [String], required: true },
    correct: { type: Number, required: true },
    explanation: { type: String, default: '' },
    citations: [citationSchema],
  },
  { _id: false }
);

const recallSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
    subject: { type: String, required: true, trim: true },
    topic: { type: String, required: true, trim: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', default: null },
    questions: [questionSchema],
    answers: [Number],
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    submitted: { type: Boolean, default: false },
    submittedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: true }
);

recallSchema.index({ owner: 1, subject: 1, topic: 1, createdAt: -1 });

export const Recall = mongoose.model('Recall', recallSchema);
