import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const usageLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    action: {
      type: String,
      enum: ["ASK_QUESTION", "GENERATE_QUIZ", "EMBEDDING", "OCR_PROCESS"],
      required: true,
      index: true
    },
    modelUsed: {
      type: String,
      required: true
    },
    promptTokens: {
      type: Number,
      default: 0
    },
    completionTokens: {
      type: Number,
      default: 0
    },
    totalTokens: {
      type: Number,
      default: 0
    },
    estimatedCostUSD: {
      type: Number,
      default: 0
    },
    latencyMs: {
      type: Number,
      default: 0
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

usageLogSchema.index({ userId: 1, timestamp: -1 });
usageLogSchema.index({ action: 1, timestamp: -1 });
usageLogSchema.plugin(tenantPlugin);

export const UsageLog = mongoose.model("UsageLog", usageLogSchema);
