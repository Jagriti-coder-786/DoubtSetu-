import mongoose from 'mongoose';

const plannerTaskSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
    dateKey: { type: String, required: true },
    subject: { type: String, required: true, trim: true },
    topic: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    minutesSpent: { type: Number, default: 0 },
  },
  { timestamps: true, strict: true }
);

plannerTaskSchema.index({ owner: 1, dateKey: 1, subject: 1, topic: 1 }, { unique: true });

export const PlannerTask = mongoose.model('PlannerTask', plannerTaskSchema);
