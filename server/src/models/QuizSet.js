import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const questionSchema = new mongoose.Schema(
  {
    questionId: {
      type: String,
      required: true
    },
    prompt: {
      type: String,
      required: true
    },
    question: {
      type: String
    },
    options: [String],
    correctIndex: Number,
    correctText: String,
    correctAnswer: String,
    explanation: String,
    sourcePage: Number,
    difficulty: {
      type: String,
      enum: ["EASY", "MEDIUM", "HARD"],
      default: "MEDIUM"
    },
    sourceDocumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document"
    },
    sourcePageNumbers: [Number],
    sourceChunkIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "DocumentChunk"
      }
    ]
  },
  { _id: false }
);

const quizSetSchema = new mongoose.Schema(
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
      required: true,
      index: true
    },
    topicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Topic",
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true
    },
    quizType: {
      type: String,
      enum: ["MCQ", "SHORT_ANSWER", "FLASHCARD", "FILL_BLANK", "MIXED"],
      default: "MCQ"
    },
    difficulty: {
      type: String,
      enum: ["EASY", "MEDIUM", "HARD"],
      default: "MEDIUM"
    },
    mode: {
      type: String,
      enum: ["PRACTICE", "EXAM", "REVISION", "ADAPTIVE"],
      default: "PRACTICE"
    },
    timeLimitMinutes: {
      type: Number,
      default: 15
    },
    totalQuestions: {
      type: Number,
      default: 5
    },
    questions: {
      type: [questionSchema],
      required: true
    }
  },
  {
    timestamps: true
  }
);

quizSetSchema.index({ userId: 1, topicId: 1 });
quizSetSchema.plugin(tenantPlugin);

export const QuizSet = mongoose.model("QuizSet", quizSetSchema);
