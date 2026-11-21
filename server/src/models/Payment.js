import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    razorpayPaymentId: {
      type: String,
      index: true
    },
    razorpaySignature: String,
    amount: {
      type: Number,
      required: true // in paise, e.g. 449900
    },
    currency: {
      type: String,
      default: "INR"
    },
    status: {
      type: String,
      enum: ["CREATED", "AUTHORIZED", "CAPTURED", "FAILED", "REFUNDED"],
      default: "CREATED",
      index: true
    },
    planId: {
      type: String,
      required: true
    },
    paymentMethod: String,
    failureReason: String,
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.plugin(tenantPlugin);

export const Payment = mongoose.model("Payment", paymentSchema);
