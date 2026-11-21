/**
 * Standardized Operational API Error
 */
export class ApiError extends Error {
  constructor(statusCode, message, code = "INTERNAL_ERROR", details = []) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = "Bad Request", details = [], code = "BAD_REQUEST") {
    return new ApiError(400, message, code, details);
  }

  static unauthorized(message = "Unauthorized access", code = "UNAUTHORIZED") {
    return new ApiError(401, message, code);
  }

  static forbidden(message = "Forbidden resource access", code = "FORBIDDEN") {
    return new ApiError(403, message, code);
  }

  static notFound(message = "Resource not found", code = "NOT_FOUND") {
    return new ApiError(404, message, code);
  }

  static conflict(message = "Resource conflict", code = "CONFLICT") {
    return new ApiError(409, message, code);
  }

  static tooManyRequests(message = "Too many requests. Please slow down.", code = "RATE_LIMITED") {
    return new ApiError(429, message, code);
  }

  static internal(message = "An unexpected server error occurred", code = "INTERNAL_SERVER_ERROR") {
    return new ApiError(500, message, code);
  }
}
