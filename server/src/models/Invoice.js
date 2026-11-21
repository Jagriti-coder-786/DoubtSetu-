import mongoose from "mongoose";
import { tenantPlugin } from "./plugins/tenantPlugin.js";

const invoiceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      required: true,
      index: true
    },
    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subscription"
    },
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    planId: {
      type: String,
      required: true
    },
    planName: {
      type: String,
      required: true
    },
    amount: {
      type: Number,
      required: true // in paise
    },
    currency: {
      type: String,
      default: "INR"
    },
    taxAmount: {
      type: Number,
      default: 0
    },
    billingDetails: {
      fullName: String,
      email: String,
      address: String
    },
    issuedAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

invoiceSchema.index({ userId: 1, issuedAt: -1 });
invoiceSchema.plugin(tenantPlugin);

export const Invoice = mongoose.model("Invoice", invoiceSchema);
