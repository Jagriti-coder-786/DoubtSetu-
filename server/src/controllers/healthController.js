import mongoose from "mongoose";
import { ApiResponse } from "../utils/apiResponse.js";
import { env } from "../config/env.js";

export class HealthController {
  static getHealth(req, res) {
    const dbStatus = mongoose.connection.readyState === 1 ? "CONNECTED" : "DISCONNECTED";
    const mem = process.memoryUsage();

    return ApiResponse.success(res, {
      status: "HEALTHY",
      service: "doubtsetu-backend",
      environment: env.nodeEnv,
      version: "1.0.0",
      nodeVersion: process.version,
      database: dbStatus,
      memory: {
        rssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024))
      },
      aiModel: env.ai?.socraticModel || "gemini-3.8-flash",
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  }
}
