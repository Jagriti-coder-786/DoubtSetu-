import mongoose from "mongoose";

const webhookEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true
    },
    event: {
      type: String,
      required: true,
      index: true
    },
    paymentId: {
      type: String,
      index: true
    },
    orderId: {
      type: String,
      index: true
    },
    status: {
      type: String,
      enum: ["PENDING", "PROCESSED", "FAILED", "IGNORED"],
      default: "PENDING",
      index: true
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    },
    errorMessage: String,
    processedAt: Date
  },
  {
    timestamps: true
  }
);

webhookEventSchema.index({ createdAt: -1 });

export const WebhookEvent = mongoose.model("WebhookEvent", webhookEventSchema);
