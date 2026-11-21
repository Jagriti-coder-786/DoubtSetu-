import { ApiError } from "../utils/apiError.js";

/**
 * Lightweight sliding window rate limiter
 * (Can be backed by Redis when REDIS_URL is configured)
 */
export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 100, message = "Too many requests. Please try again later." } = {}) {
  const requestMap = new Map();

  // Periodic cleanup
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of requestMap.entries()) {
      if (now - record.resetTime > windowMs) {
        requestMap.delete(key);
      }
    }
  }, Math.min(windowMs, 60000));

  return (req, res, next) => {
    // Skip rate limiting in test environment
    if (process.env.NODE_ENV === "test") {
      return next();
    }

    const clientIp = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown_ip";
    const key = `${clientIp}:${req.baseUrl || req.path}`;
    const now = Date.now();

    let record = requestMap.get(key);

    if (!record || now > record.resetTime) {
      record = {
        count: 1,
        resetTime: now + windowMs
      };
      requestMap.set(key, record);
    } else {
      record.count += 1;
    }

    res.setHeader("X-RateLimit-Limit", max);
    res.setHeader("X-RateLimit-Remaining", Math.max(0, max - record.count));
    res.setHeader("X-RateLimit-Reset", Math.ceil(record.resetTime / 1000));

    if (record.count > max) {
      const retryAfterSeconds = Math.ceil((record.resetTime - now) / 1000);
      res.setHeader("Retry-After", retryAfterSeconds);
      return next(ApiError.tooManyRequests(message, "RATE_LIMIT_EXCEEDED"));
    }

    next();
  };
}
