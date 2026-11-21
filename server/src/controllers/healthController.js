import mongoose from "mongoose";
import { ApiResponse } from "../utils/apiResponse.js";
import { env } from "../config/env.js";

export class HealthController {
  static getHealth(req, res) {
    const dbStatus = mongoose.connection.readyState === 1 ? "CONNECTED" : "DISCONNECTED";

    return ApiResponse.success(res, {
      status: "HEALTHY",
      service: "doubtsetu-backend",
      environment: env.nodeEnv,
      version: "1.0.0",
      database: dbStatus,
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  }
}
