/**
 * Standardized API Success Response Envelope
 */
export class ApiResponse {
  constructor(data = null, meta = {}) {
    this.success = true;
    this.data = data;
    this.meta = {
      timestamp: new Date().toISOString(),
      ...meta
    };
  }

  static success(res, data = null, statusCode = 200, meta = {}) {
    return res.status(statusCode).json(new ApiResponse(data, meta));
  }

  static created(res, data = null, meta = {}) {
    return res.status(201).json(new ApiResponse(data, meta));
  }
}
