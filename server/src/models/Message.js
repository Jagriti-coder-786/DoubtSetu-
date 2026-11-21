import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const citationSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document"
    },
    documentName: String,
    title: String,
    pageNumber: Number,
    chunkId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DocumentChunk"
    },
    supportingText: String,
    snippet: String
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    sender: {
      type: String,
      enum: ["USER", "AI", "SYSTEM"],
      required: true
    },
    stage: {
      type: String,
      enum: ["HINT", "EXPLANATION", "ANSWER", "GENERAL"],
      default: "HINT"
    },
    content: {
      type: String,
      required: true
    },
    citations: [citationSchema],
    promptTokens: {
      type: Number,
      default: 0
    },
    completionTokens: {
      type: Number,
      default: 0
    },
    userFeedback: {
      type: String,
      enum: ["HELPFUL", "UNHELPFUL", "TOO_EASY", "TOO_HARD", "NONE"],
      default: "NONE"
    }
  },
  {
    timestamps: true
  }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });
messageSchema.plugin(tenantPlugin);

export const Message = mongoose.model("Message", messageSchema);
