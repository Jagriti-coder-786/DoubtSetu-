import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const revisionScheduleSchema = new mongoose.Schema(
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
    scheduledFor: {
      type: Date,
      required: true,
      index: true
    },
    priorityRank: {
      type: Number,
      default: 1
    },
    status: {
      type: String,
      enum: ["PENDING", "COMPLETED", "SKIPPED", "OVERDUE"],
      default: "PENDING",
      index: true
    }
  },
  {
    timestamps: true
  }
);

revisionScheduleSchema.index({ userId: 1, scheduledFor: 1, status: 1 });
revisionScheduleSchema.plugin(tenantPlugin);

export const RevisionSchedule = mongoose.model("RevisionSchedule", revisionScheduleSchema);
