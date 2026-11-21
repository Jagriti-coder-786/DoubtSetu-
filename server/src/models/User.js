import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email address."]
    },
    passwordHash: {
      type: String,
      required: true
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    role: {
      type: String,
      enum: ["STUDENT", "ADMIN"],
      default: "STUDENT"
    },
    planTier: {
      type: String,
      enum: ["FREE", "PRO"],
      default: "FREE"
    },
    targetExam: {
      type: String,
      trim: true
    },
    targetExamDate: {
      type: Date
    },
    streakDays: {
      type: Number,
      default: 0,
      min: 0
    },
    lastActiveDate: {
      type: Date,
      default: Date.now
    },
    isVerified: {
      type: Boolean,
      default: false
    },
    isSuspended: {
      type: Boolean,
      default: false,
      index: true
    },
    suspendedReason: String,
    suspendedAt: Date,
    verificationTokenHash: String,
    passwordResetTokenHash: String,
    passwordResetExpires: Date
  },
  {
    timestamps: true
  }
);

userSchema.index({ role: 1 });
userSchema.index({ targetExamDate: 1 });

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.statics.hashPassword = async function (password) {
  return bcrypt.hash(password, 12);
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.verificationTokenHash;
  delete obj.passwordResetTokenHash;
  delete obj.passwordResetExpires;
  return obj;
};

export const User = mongoose.model("User", userSchema);
