import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const documentChunkSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      index: true
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      index: true
    },
    topicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Topic",
      index: true
    },
    pageNumber: {
      type: Number,
      required: true,
      min: 1
    },
    pageStart: {
      type: Number,
      required: true,
      min: 1
    },
    pageEnd: {
      type: Number,
      required: true,
      min: 1
    },
    heading: {
      type: String,
      default: "",
      trim: true
    },
    metadata: {
      type: Map,
      of: String,
      default: () => new Map()
    },
    chunkIndex: {
      type: Number,
      required: true,
      min: 0
    },
    text: {
      type: String,
      required: true,
      minlength: 20,
      maxlength: 4000
    },
    tokenCount: {
      type: Number,
      required: true
    },
    embedding: {
      type: [Number],
      required: true,
      validate: [
        (val) => val.length === 768,
        "Vector embedding must have exactly 768 dimensions."
      ]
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

documentChunkSchema.index({ userId: 1, documentId: 1, chunkIndex: 1 });
documentChunkSchema.plugin(tenantPlugin);

export const DocumentChunk = mongoose.model("DocumentChunk", documentChunkSchema);
