import mongoose from 'mongoose';

const historyPointSchema = new mongoose.Schema(
  {
    score: Number,
    accuracy: Number,
    independence: Number,
    hintPenalty: Number,
    delayedRecall: Number,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const masterySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
    subject: { type: String, required: true, trim: true },
    topic: { type: String, required: true, trim: true },
    unit: { type: String, default: '' },
    chapter: { type: String, default: '' },
    score: { type: Number, required: true, min: 0, max: 100 },
    accuracyAvg: { type: Number, default: 0 },
    independenceAvg: { type: Number, default: 70 },
    hintDependencyScore: { type: Number, default: 80 },
    delayedRecallScore: { type: Number, default: 0 },
    dueAt: { type: Date, required: true },
    intervalDays: { type: Number, required: true },
    reviewCount: { type: Number, default: 1 },
    history: [historyPointSchema],
  },
  { timestamps: true, strict: true }
);

masterySchema.index({ owner: 1, subject: 1, topic: 1 }, { unique: true });
masterySchema.index({ owner: 1, dueAt: 1, score: 1 });

export const Mastery = mongoose.model('Mastery', masterySchema);
