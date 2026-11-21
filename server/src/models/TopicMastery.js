import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const topicMasterySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    topicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Topic",
      required: true,
      index: true
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: true,
      index: true
    },
    masteryScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    status: {
      type: String,
      enum: ["CRITICAL", "WEAK", "DEVELOPING", "GOOD", "MASTERED"],
      default: "CRITICAL",
      index: true
    },
    totalAttempts: {
      type: Number,
      default: 0
    },
    successfulRecalls: {
      type: Number,
      default: 0
    },
    incorrectAttempts: {
      type: Number,
      default: 0
    },
    bayesianProbability: {
      type: Number,
      default: 0.5
    },
    alpha: {
      type: Number,
      default: 1
    },
    beta: {
      type: Number,
      default: 1
    },
    easinessFactor: {
      type: Number,
      default: 2.5,
      min: 1.3
    },
    repetitionIntervalDays: {
      type: Number,
      default: 1
    },
    repetitionCount: {
      type: Number,
      default: 0
    },
    lastRecallQuality: {
      type: Number,
      min: 0,
      max: 5
    },
    lastRevisedAt: Date,
    nextRevisionDate: {
      type: Date,
      default: Date.now,
      index: true
    },
    reviewHistory: [
      {
        reviewedAt: {
          type: Date,
          default: Date.now
        },
        quality: Number,
        easinessFactor: Number,
        intervalDays: Number,
        repetitionCount: Number
      }
    ]
  },
  {
    timestamps: true
  }
);

topicMasterySchema.index({ userId: 1, topicId: 1 }, { unique: true });
topicMasterySchema.index({ userId: 1, status: 1 });
topicMasterySchema.index({ userId: 1, nextRevisionDate: 1 });
topicMasterySchema.plugin(tenantPlugin);

export const TopicMastery = mongoose.model("TopicMastery", topicMasterySchema);
