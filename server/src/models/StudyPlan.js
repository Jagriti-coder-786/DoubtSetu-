import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const targetTopicSchema = new mongoose.Schema(
  {
    topicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Topic",
      required: true
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: true
    },
    priority: {
      type: String,
      enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
      default: "MEDIUM"
    },
    estimatedMinutes: {
      type: Number,
      default: 30
    },
    isCompleted: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const studyPlanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    planDate: {
      type: Date,
      required: true
    },
    dailyGoalMinutes: {
      type: Number,
      default: 120
    },
    targetTopics: [targetTopicSchema],
    completionRate: {
      type: Number,
      default: 0
    },
    isStreakMaintained: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

studyPlanSchema.index({ userId: 1, planDate: 1 }, { unique: true });
studyPlanSchema.plugin(tenantPlugin);

export const StudyPlan = mongoose.model("StudyPlan", studyPlanSchema);
