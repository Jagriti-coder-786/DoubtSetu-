import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const topicSchema = new mongoose.Schema(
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
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200
    },
    unitName: {
      type: String,
      trim: true
    },
    chapterName: {
      type: String,
      trim: true
    },
    sequenceOrder: {
      type: Number,
      default: 0
    },
    difficultyLevel: {
      type: String,
      enum: ["EASY", "MEDIUM", "HARD"],
      default: "MEDIUM"
    },
    isCoreSyllabus: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

topicSchema.index({ userId: 1, subjectId: 1, sequenceOrder: 1 });
topicSchema.plugin(tenantPlugin);

export const Topic = mongoose.model("Topic", topicSchema);
