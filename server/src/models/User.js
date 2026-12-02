import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    salt: { type: String, required: true },
    hash: { type: String, required: true },
    theme: { type: String, enum: ['light', 'dark'], default: 'light' },
    target: { type: Number, enum: [15, 30, 45, 60, 90], default: 45 },
    reduceMotion: { type: Boolean, default: false },
    streakDays: { type: Number, default: 0 },
    lastStudyDate: { type: String, default: '' },
    totalStudyMinutes: { type: Number, default: 0 },
  },
  { timestamps: true, strict: true }
);

export const User = mongoose.model('User', userSchema);
