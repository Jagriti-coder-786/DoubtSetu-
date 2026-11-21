import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const conversationSchema = new mongoose.Schema(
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
      required: false,
      index: true
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: false,
      index: true
    },
    topicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Topic",
      index: true
    },
    title: {
      type: String,
      default: "New Doubt Session",
      trim: true
    },
    currentStage: {
      type: String,
      enum: ["HINT", "EXPLANATION", "ANSWER", "RESOLVED"],
      default: "HINT"
    },
    totalMessages: {
      type: Number,
      default: 0
    },
    isPinned: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

conversationSchema.index({ userId: 1, updatedAt: -1 });
conversationSchema.plugin(tenantPlugin);

export const Conversation = mongoose.model("Conversation", conversationSchema);
