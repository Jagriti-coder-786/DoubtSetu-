import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const subjectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    code: {
      type: String,
      trim: true
    },
    icon: {
      type: String,
      default: "BookOpen"
    },
    color: {
      type: String,
      default: "#6366F1"
    },
    totalTopics: {
      type: Number,
      default: 0
    },
    masteredTopics: {
      type: Number,
      default: 0
    },
    isArchived: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

subjectSchema.index({ userId: 1, name: 1 }, { unique: true });
subjectSchema.index({ userId: 1, isArchived: 1 });
subjectSchema.plugin(tenantPlugin);

export const Subject = mongoose.model("Subject", subjectSchema);
