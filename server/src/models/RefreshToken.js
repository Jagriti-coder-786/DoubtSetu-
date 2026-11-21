import mongoose from "mongoose";

const refreshTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true
    },
    deviceInfo: {
      type: String,
      default: "Unknown Device"
    },
    ipAddress: {
      type: String,
      default: "0.0.0.0"
    },
    isRevoked: {
      type: Boolean,
      default: false
    },
    replacedByTokenHash: {
      type: String
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 } // TTL Index: MongoDB automatically purges expired tokens
    }
  },
  {
    timestamps: true
  }
);

refreshTokenSchema.index({ userId: 1, isRevoked: 1 });

export const RefreshToken = mongoose.model("RefreshToken", refreshTokenSchema);
