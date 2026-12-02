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

const entrySchema = new mongoose.Schema(
  {
    stage: { type: Number, required: true },
    label: { type: String, enum: ['Hint', 'Explanation', 'Answer'], required: true },
    text: { type: String, required: true },
    attemptFeedback: { type: String, default: '' },
    understandingLevel: {
      type: String,
      enum: ['initial', 'needs_direction', 'partial', 'solid'],
      default: 'initial',
    },
    misconception: { type: String, default: '' },
    citations: [citationSchema],
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const attemptSchema = new mongoose.Schema(
  {
    stage: { type: Number, required: true },
    text: { type: String, required: true },
    understandingLevel: {
      type: String,
      enum: ['needs_direction', 'partial', 'solid'],
      default: 'partial',
    },
    independenceScore: { type: Number, default: 65 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
    subject: { type: String, required: true, trim: true },
    topic: { type: String, required: true, trim: true },
    question: { type: String, required: true, trim: true },
    stage: { type: Number, enum: [0, 1, 2], default: 0 },
    entries: [entrySchema],
    attempts: [attemptSchema],
    hintsUsed: { type: Number, default: 1 },
    independenceScore: { type: Number, default: 70 },
    revision: { type: Number, default: 0 },
  },
  { timestamps: true, strict: true }
);

sessionSchema.index({ owner: 1, updatedAt: -1 });

export const Session = mongoose.model('Session', sessionSchema);
