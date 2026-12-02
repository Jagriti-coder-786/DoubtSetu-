import mongoose from 'mongoose';

const documentFileSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
    documentId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true, ref: 'Document' },
    mimeType: { type: String, default: 'application/pdf' },
    data: { type: Buffer, required: true },
  },
  { timestamps: true, strict: true }
);

export const DocumentFile = mongoose.model('DocumentFile', documentFileSchema);
