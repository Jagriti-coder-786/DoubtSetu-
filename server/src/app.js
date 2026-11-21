import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import { env } from "./config/env.js";
import { configureSecurityHeaders } from "./middleware/securityHeaders.js";
import { errorHandler, notFoundHandler } from "./middleware/errorMiddleware.js";
import apiRouter from "./routes/index.js";

const app = express();

// Security Headers
app.use(configureSecurityHeaders);

// CORS Configuration
const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || env.allowedOrigins.includes(origin) || !env.isProduction) {
      callback(null, true);
    } else {
      callback(new Error("CORS policy violation: Origin not allowed"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"]
};
app.use(cors(corsOptions));

// HTTP Request Logging
if (!env.isTest) {
  app.use(morgan(env.isProduction ? "combined" : "dev"));
}

// Body Parsing with raw buffer capture for HMAC webhook verification
app.use(
  express.json({
    limit: "1mb",
    verify: (req, res, buf) => {
      req.rawBody = buf;
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Cookie Parsing with signed secret
app.use(cookieParser(env.cookieSecret));

// Mount Primary API Router
app.use(env.apiPrefix, apiRouter);

// 404 Route Not Found
app.use(notFoundHandler);

// Centralized RFC 7807 Error Handler
app.use(errorHandler);

export default app;
