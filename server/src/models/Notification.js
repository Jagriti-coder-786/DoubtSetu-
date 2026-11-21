import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    type: {
      type: String,
      enum: ["REVISION_DUE", "STREAK_ALERT", "DOCUMENT_PROCESSED", "PAYMENT_SUCCESS", "SYSTEM_UPDATE"],
      required: true
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true
    },
    actionLink: String
  },
  {
    timestamps: true
  }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.plugin(tenantPlugin);

export const Notification = mongoose.model("Notification", notificationSchema);
