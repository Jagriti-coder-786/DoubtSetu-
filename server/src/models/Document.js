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
      enum: [
        "PENDING_UPLOAD",
        "UPLOADED",
        "VALIDATING",
        "EXTRACTING",
        "OCR_REQUIRED",
        "SYLLABUS_ANALYSIS",
        "CHUNKING",
        "EMBEDDING",
        "INDEXING",
        "COMPLETED",
        "FAILED"
      ],
      default: "PENDING_UPLOAD",
      index: true
    },
    processingProgress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    processingLogs: [
      {
        stage: { type: String, required: true },
        message: { type: String, required: true },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    retryCount: {
      type: Number,
      default: 0,
      min: 0
    },
    textDensity: {
      type: Number,
      default: 0
    },
    totalChunks: {
      type: Number,
      default: 0
    },
    extractedSyllabus: {
      documentTitle: { type: String },
      subject: { type: String },
      confidenceScore: { type: Number, default: 0 },
      units: [
        {
          unitNumber: { type: Number },
          unitTitle: { type: String },
          chapters: [
            {
              chapterTitle: { type: String },
              topics: [{ type: String }],
              subtopics: [{ type: String }]
            }
          ]
        }
      ]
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
