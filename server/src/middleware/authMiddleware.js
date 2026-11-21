import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/apiError.js";

/**
 * JWT Authentication Middleware
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(ApiError.unauthorized("Authentication required. Please provide a Bearer token.", "NO_TOKEN"));
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, env.jwt.accessSecret);

    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(ApiError.unauthorized("The user associated with this token no longer exists.", "USER_NOT_FOUND"));
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return next(ApiError.unauthorized("Access token has expired. Please refresh your session.", "TOKEN_EXPIRED"));
    }
    return next(ApiError.unauthorized("Invalid access token.", "INVALID_TOKEN"));
  }
}
