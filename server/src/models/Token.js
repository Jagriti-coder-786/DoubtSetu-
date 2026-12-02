import mongoose from 'mongoose';

const tokenSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
    digest: { type: String, required: true, unique: true },
    expires: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true, strict: true }
);

export const Token = mongoose.model('Token', tokenSchema);
