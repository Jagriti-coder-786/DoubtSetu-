import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { RefreshToken } from "../models/RefreshToken.js";
import { ApiError } from "../utils/apiError.js";
import { logger } from "../utils/logger.js";

/**
 * Token Service: JWT Access Tokens + Cryptographically Hashed Refresh Token Rotation
 */
export class TokenService {
  /**
   * Generate short-lived stateless Access Token (15 minutes)
   */
  static generateAccessToken(user) {
    const payload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      planTier: user.planTier
    };

    return jwt.sign(payload, env.jwt.accessSecret, {
      expiresIn: env.jwt.accessExpiry
    });
  }

  /**
   * Hash a raw refresh token using SHA-256
   */
  static hashToken(rawToken) {
    return crypto.createHash("sha256").update(rawToken).digest("hex");
  }

  /**
   * Create a long-lived stateful Refresh Token (7 days) with automated family tracking
   */
  static async createRefreshToken(userId, { deviceInfo = "Unknown Device", ipAddress = "0.0.0.0" } = {}) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await RefreshToken.create({
      userId,
      tokenHash,
      deviceInfo,
      ipAddress,
      expiresAt
    });

    return { rawToken, expiresAt };
  }

  /**
   * Rotate an existing refresh token with Family Breach Revocation Detection
   */
  static async rotateRefreshToken(rawToken, { deviceInfo, ipAddress } = {}) {
    const tokenHash = this.hashToken(rawToken);

    // Find the token record
    const existingToken = await RefreshToken.findOne({ tokenHash });

    if (!existingToken) {
      throw ApiError.unauthorized("Invalid or expired session. Please sign in again.", "INVALID_SESSION");
    }

    // Check if token has expired
    if (existingToken.expiresAt < new Date()) {
      await RefreshToken.deleteOne({ _id: existingToken._id });
      throw ApiError.unauthorized("Your session has expired. Please sign in again.", "SESSION_EXPIRED");
    }

    // BREACH DETECTION: If a revoked token is reused, revoke the ENTIRE token family for this user
    if (existingToken.isRevoked) {
      logger.warn(`[SECURITY ALERT] Revoked refresh token reuse detected for user ${existingToken.userId}. Invalidating all user sessions!`);
      await RefreshToken.deleteMany({ userId: existingToken.userId });
      throw ApiError.unauthorized("Security alert: Compromised session detected. All sessions have been logged out.", "SESSION_BREACH");
    }

    // Generate new token pair
    const newRawToken = crypto.randomBytes(32).toString("hex");
    const newTokenHash = this.hashToken(newRawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Invalidate existing token and record replacement
    existingToken.isRevoked = true;
    existingToken.replacedByTokenHash = newTokenHash;
    await existingToken.save();

    // Persist new token in the chain
    await RefreshToken.create({
      userId: existingToken.userId,
      tokenHash: newTokenHash,
      deviceInfo: deviceInfo || existingToken.deviceInfo,
      ipAddress: ipAddress || existingToken.ipAddress,
      expiresAt
    });

    return {
      userId: existingToken.userId,
      rawToken: newRawToken,
      expiresAt
    };
  }

  /**
   * Revoke a single refresh token (Logout)
   */
  static async revokeRefreshToken(rawToken) {
    if (!rawToken) return;
    const tokenHash = this.hashToken(rawToken);
    await RefreshToken.deleteOne({ tokenHash });
  }

  /**
   * Set the HttpOnly Secure SameSite=Strict cookie on the Express response
   */
  static setRefreshTokenCookie(res, rawToken, expiresAt) {
    res.cookie("refreshToken", rawToken, {
      httpOnly: true,
      secure: env.isProduction,
      sameSite: "strict",
      expires: expiresAt,
      path: "/api/auth" // Scoped strictly to auth endpoints
    });
  }

  /**
   * Clear the refresh token cookie
   */
  static clearRefreshTokenCookie(res) {
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: env.isProduction,
      sameSite: "strict",
      path: "/api/auth"
    });
  }
}
