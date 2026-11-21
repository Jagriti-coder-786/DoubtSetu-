import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { logger } from "./utils/logger.js";

async function bootstrap() {
  try {
    // 1. Connect to Database
    await connectDB();

    // 2. Start Express HTTP Server
    const server = app.listen(env.port, () => {
      logger.info(`===============================================`);
      logger.info(`  DOUBTSETU API GATEWAY RUNNING`);
      logger.info(`  Environment : ${env.nodeEnv}`);
      logger.info(`  Port        : ${env.port}`);
      logger.info(`  API Prefix  : ${env.apiPrefix}`);
      logger.info(`  App Client  : ${env.appUrl}`);
      logger.info(`===============================================`);
    });

    // Graceful Shutdown Handlers
    const handleShutdown = async (signal) => {
      logger.info(`Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        logger.info("HTTP Server closed.");
        await disconnectDB();
        process.exit(0);
      });

      // Force shutdown after 10s timeout
      setTimeout(() => {
        logger.error("Could not close connections in time, forcefully shutting down.");
        process.exit(1);
      }, 10000);
    };

    process.on("SIGTERM", () => handleShutdown("SIGTERM"));
    process.on("SIGINT", () => handleShutdown("SIGINT"));
  } catch (error) {
    logger.error("Failed to bootstrap server:", error);
    process.exit(1);
  }
}

bootstrap();
