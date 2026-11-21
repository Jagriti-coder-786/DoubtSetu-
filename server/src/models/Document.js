import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const documentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200
    },
    originalFileName: {
      type: String,
      required: true
    },
    fileSize: {
      type: Number,
      required: true
    },
    mimeType: {
      type: String,
      default: "application/pdf"
    },
    fileSha256: {
      type: String,
      required: true
    },
    storageKey: {
      type: String,
      required: true
    },
    totalPages: {
      type: Number,
      default: 0
    },
    documentType: {
      type: String,
      enum: ["SYLLABUS", "STUDY_MATERIAL", "QUESTION_BANK", "OTHER"],
      default: "STUDY_MATERIAL"
    },
    processingStatus: {
      type: String,
      enum: ["PENDING_UPLOAD", "UPLOADED", "PROCESSING", "COMPLETED", "FAILED"],
      default: "PENDING_UPLOAD",
      index: true
    },
    processingError: String,
    isScanned: {
      type: Boolean,
      default: false
    },
    ocrEngineUsed: {
      type: String,
      enum: ["NONE", "TESSERACT", "GEMINI_VISION"],
      default: "NONE"
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true
    }
  },
  {
    timestamps: true
  }
);

documentSchema.index({ userId: 1, fileSha256: 1 });
documentSchema.index({ userId: 1, isArchived: 1 });
documentSchema.plugin(tenantPlugin);

export const Document = mongoose.model("Document", documentSchema);
