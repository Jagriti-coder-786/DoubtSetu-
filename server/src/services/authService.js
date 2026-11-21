import { User } from "../models/User.js";
import { TokenService } from "./tokenService.js";
import { ApiError } from "../utils/apiError.js";

/**
 * Authentication Business Logic Service
 */
export class AuthService {
  /**
   * Register a new user
   */
  static async register({ email, password, fullName, targetExam, targetExamDate }, clientMeta = {}) {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw ApiError.conflict("An account with this email address already exists.", "EMAIL_ALREADY_EXISTS");
    }

    const passwordHash = await User.hashPassword(password);

    const user = await User.create({
      email,
      passwordHash,
      fullName,
      targetExam,
      targetExamDate: targetExamDate ? new Date(targetExamDate) : undefined,
      role: "STUDENT",
      planTier: "FREE"
    });

    const accessToken = TokenService.generateAccessToken(user);
    const { rawToken: refreshToken, expiresAt } = await TokenService.createRefreshToken(user._id, clientMeta);

    return {
      user: user.toSafeObject(),
      accessToken,
      refreshToken,
      refreshTokenExpiresAt: expiresAt
    };
  }

  /**
   * Login with email and password
   */
  static async login({ email, password }, clientMeta = {}) {
    const user = await User.findOne({ email });
    if (!user) {
      throw ApiError.unauthorized("The email or password provided is incorrect.", "INVALID_CREDENTIALS");
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw ApiError.unauthorized("The email or password provided is incorrect.", "INVALID_CREDENTIALS");
    }

    // Update last active timestamp
    user.lastActiveDate = new Date();
    await user.save();

    const accessToken = TokenService.generateAccessToken(user);
    const { rawToken: refreshToken, expiresAt } = await TokenService.createRefreshToken(user._id, clientMeta);

    return {
      user: user.toSafeObject(),
      accessToken,
      refreshToken,
      refreshTokenExpiresAt: expiresAt
    };
  }

  /**
   * Refresh session tokens
   */
  static async refresh(rawRefreshToken, clientMeta = {}) {
    if (!rawRefreshToken) {
      throw ApiError.unauthorized("Refresh token is required.", "MISSING_REFRESH_TOKEN");
    }

    const { userId, rawToken: newRefreshToken, expiresAt } = await TokenService.rotateRefreshToken(
      rawRefreshToken,
      clientMeta
    );

    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.unauthorized("User account no longer exists.", "USER_NOT_FOUND");
    }

    const newAccessToken = TokenService.generateAccessToken(user);

    return {
      user: user.toSafeObject(),
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      refreshTokenExpiresAt: expiresAt
    };
  }

  /**
   * Logout user
   */
  static async logout(rawRefreshToken) {
    if (rawRefreshToken) {
      await TokenService.revokeRefreshToken(rawRefreshToken);
    }
  }

  /**
   * Get current authenticated user profile
   */
  static async getProfile(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.notFound("User not found.", "USER_NOT_FOUND");
    }
    return user.toSafeObject();
  }
}
