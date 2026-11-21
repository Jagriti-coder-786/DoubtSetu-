import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    planId: {
      type: String,
      enum: ["FREE_TIER", "PRO_MONTHLY", "PRO_ANNUAL"],
      required: true
    },
    status: {
      type: String,
      enum: ["ACTIVE", "EXPIRED", "CANCELLED", "PAST_DUE"],
      default: "ACTIVE",
      index: true
    },
    startedAt: {
      type: Date,
      default: Date.now
    },
    validUntil: {
      type: Date,
      required: true,
      index: true
    },
    autoRenew: {
      type: Boolean,
      default: false
    },
    paymentProvider: {
      type: String,
      default: "RAZORPAY"
    },
    latestPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment"
    }
  },
  {
    timestamps: true
  }
);

subscriptionSchema.index({ userId: 1, status: 1 });
subscriptionSchema.plugin(tenantPlugin);

export const Subscription = mongoose.model("Subscription", subscriptionSchema);
