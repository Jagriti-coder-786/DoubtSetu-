import Joi from "joi";
import { AuthService } from "../services/authService.js";
import { TokenService } from "../services/tokenService.js";
import { ApiResponse } from "../utils/apiResponse.js";

// Joi Validation Schemas
export const registerSchema = {
  body: Joi.object({
    email: Joi.string().email({ tlds: { allow: false } }).required().messages({
      "string.email": "Please provide a valid email address.",
      "any.required": "Email is required."
    }),
    password: Joi.string()
      .min(8)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .required()
      .messages({
        "string.min": "Password must be at least 8 characters long.",
        "string.pattern.base": "Password must contain at least one uppercase letter, one lowercase letter, and one number."
      }),
    fullName: Joi.string().trim().min(2).max(100).required(),
    targetExam: Joi.string().trim().optional(),
    targetExamDate: Joi.date().iso().optional()
  })
};

export const loginSchema = {
  body: Joi.object({
    email: Joi.string().email({ tlds: { allow: false } }).required(),
    password: Joi.string().required()
  })
};

export class AuthController {
  static async register(req, res, next) {
    try {
      const clientMeta = {
        deviceInfo: req.headers["user-agent"] || "Unknown Device",
        ipAddress: req.ip || req.socket.remoteAddress || "0.0.0.0"
      };

      const result = await AuthService.register(req.body, clientMeta);
      
      TokenService.setRefreshTokenCookie(res, result.refreshToken, result.refreshTokenExpiresAt);

      return ApiResponse.created(res, {
        user: result.user,
        accessToken: result.accessToken
      });
    } catch (error) {
      next(error);
    }
  }

  static async login(req, res, next) {
    try {
      const clientMeta = {
        deviceInfo: req.headers["user-agent"] || "Unknown Device",
        ipAddress: req.ip || req.socket.remoteAddress || "0.0.0.0"
      };

      const result = await AuthService.login(req.body, clientMeta);

      TokenService.setRefreshTokenCookie(res, result.refreshToken, result.refreshTokenExpiresAt);

      return ApiResponse.success(res, {
        user: result.user,
        accessToken: result.accessToken
      });
    } catch (error) {
      next(error);
    }
  }

  static async refresh(req, res, next) {
    try {
      const rawRefreshToken = req.cookies?.refreshToken;
      const clientMeta = {
        deviceInfo: req.headers["user-agent"] || "Unknown Device",
        ipAddress: req.ip || req.socket.remoteAddress || "0.0.0.0"
      };

      const result = await AuthService.refresh(rawRefreshToken, clientMeta);

      TokenService.setRefreshTokenCookie(res, result.refreshToken, result.refreshTokenExpiresAt);

      return ApiResponse.success(res, {
        user: result.user,
        accessToken: result.accessToken
      });
    } catch (error) {
      TokenService.clearRefreshTokenCookie(res);
      next(error);
    }
  }

  static async logout(req, res, next) {
    try {
      const rawRefreshToken = req.cookies?.refreshToken;
      await AuthService.logout(rawRefreshToken);
      TokenService.clearRefreshTokenCookie(res);

      return ApiResponse.success(res, { message: "Successfully logged out." });
    } catch (error) {
      next(error);
    }
  }

  static async me(req, res, next) {
    try {
      const profile = await AuthService.getProfile(req.user._id);
      return ApiResponse.success(res, { user: profile });
    } catch (error) {
      next(error);
    }
  }
}
