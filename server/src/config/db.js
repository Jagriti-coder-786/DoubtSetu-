import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

/**
 * Connect to MongoDB with connection pooling and reconnection logic
 */
export async function connectDB(uri = env.mongoUri) {
  try {
    const conn = await mongoose.connect(uri, {
      maxPoolSize: 25,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000
    });

    logger.info(`MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);

    mongoose.connection.on("error", (err) => {
      logger.error("MongoDB runtime connection error:", err);
    });

    mongoose.connection.on("disconnected", () => {
      logger.warn("MongoDB disconnected. Attempting reconnection...");
    });

    return conn;
  } catch (error) {
    logger.error("Failed to connect to MongoDB:", error);
    if (!env.isTest) {
      process.exit(1);
    }
    throw error;
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  logger.info("MongoDB Disconnected cleanly.");
}
