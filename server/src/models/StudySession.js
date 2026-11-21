import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const studySessionSchema = new mongoose.Schema(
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
    topicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Topic",
      index: true
    },
    sessionType: {
      type: String,
      enum: ["SOCRATIC_CHAT", "QUIZ_ATTEMPT", "FLASHCARD_DRILL", "SYLLABUS_REVIEW"],
      required: true
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1
    },
    questionsEngaged: {
      type: Number,
      default: 0
    },
    startedAt: {
      type: Date,
      required: true
    },
    endedAt: {
      type: Date,
      required: true
    }
  },
  {
    timestamps: true
  }
);

studySessionSchema.index({ userId: 1, startedAt: -1 });
studySessionSchema.plugin(tenantPlugin);

export const StudySession = mongoose.model("StudySession", studySessionSchema);
