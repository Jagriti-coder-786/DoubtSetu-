import mongoose from 'mongoose';

const embeddingCacheSchema = new mongoose.Schema(
  {
    hash: { type: String, required: true },
    model: { type: String, required: true },
    dimensions: { type: Number, required: true },
    vector: { type: [Number], required: true },
  },
  { timestamps: true, strict: true }
);

embeddingCacheSchema.index({ hash: 1, model: 1, dimensions: 1 }, { unique: true });

export const EmbeddingCache = mongoose.model('EmbeddingCache', embeddingCacheSchema);
