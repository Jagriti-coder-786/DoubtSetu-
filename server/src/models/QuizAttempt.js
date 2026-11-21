import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const responseSchema = new mongoose.Schema(
  {
    questionId: {
      type: String,
      required: true
    },
    selectedOption: Number,
    textAnswer: String,
    isCorrect: {
      type: Boolean,
      required: true
    },
    timeSpentSeconds: {
      type: Number,
      default: 0
    },
    flaggedForReview: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    quizSetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QuizSet",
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
      required: true,
      index: true
    },
    mode: {
      type: String,
      enum: ["PRACTICE", "EXAM", "REVISION", "ADAPTIVE"],
      default: "PRACTICE"
    },
    responses: {
      type: [responseSchema],
      required: true
    },
    totalQuestions: {
      type: Number,
      required: true
    },
    correctCount: {
      type: Number,
      required: true
    },
    accuracyPercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    durationSeconds: {
      type: Number,
      required: true
    },
    quality: {
      type: Number,
      min: 0,
      max: 5,
      default: 3
    },
    scoreDelta: {
      type: Number,
      default: 0
    },
    completedAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

quizAttemptSchema.index({ userId: 1, topicId: 1, completedAt: -1 });
quizAttemptSchema.plugin(tenantPlugin);

export const QuizAttempt = mongoose.model("QuizAttempt", quizAttemptSchema);
