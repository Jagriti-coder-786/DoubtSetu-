import { ApiError } from "../utils/apiError.js";
import { logger } from "../utils/logger.js";
import { env } from "../config/env.js";

/**
 * Centralized Error-Handling Middleware
 */
export function errorHandler(err, req, res, next) {
  let error = err;

  // Convert non-ApiError instances
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || (error.name === "ValidationError" ? 400 : 500);
    const message = error.message || "An unexpected internal server error occurred.";
    const code = error.name || "INTERNAL_ERROR";
    const details = error.details || [];
    error = new ApiError(statusCode, message, code, details);
  }

  // Handle Mongoose Duplicate Key Error (E11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "field";
    error = ApiError.conflict(`An entity with that ${field} already exists.`, "DUPLICATE_ENTITY");
  }

  // Handle Multer and File Upload Errors
  if (err.name === "MulterError" || (err.message && err.message.includes("Only PDF documents are allowed"))) {
    error = ApiError.badRequest(err.message, "INVALID_FILE_UPLOAD");
  }

  // Handle JWT Errors
  if (err.name === "JsonWebTokenError") {
    error = ApiError.unauthorized("Invalid access token signature.", "INVALID_TOKEN");
  } else if (err.name === "TokenExpiredError") {
    error = ApiError.unauthorized("Access token has expired. Please refresh your session.", "TOKEN_EXPIRED");
  }

  // Log error
  if (error.statusCode >= 500) {
    logger.error(`[${req.method} ${req.originalUrl}] - ${error.message}`, err);
  } else {
    logger.warn(`[${req.method} ${req.originalUrl}] - ${error.message} (${error.code})`);
  }

  const responsePayload = {
    success: false,
    error: {
      code: error.code,
      message: error.message,
      details: error.details,
      requestId: req.headers["x-request-id"] || `req_${Date.now().toString(36)}`,
      timestamp: new Date().toISOString()
    }
  };

  if (!env.isProduction && error.statusCode >= 500) {
    responsePayload.error.stack = err.stack;
  }

  res.status(error.statusCode).json(responsePayload);
}

/**
 * 404 Route Not Found Middleware
 */
export function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`, "ROUTE_NOT_FOUND"));
}
