import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Joi from "joi";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config();

const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "production", "test").default("development"),
  PORT: Joi.number().port().default(5000),
  API_PREFIX: Joi.string().default("/api"),
  APP_URL: Joi.string().uri().default("http://localhost:5173"),
  ALLOWED_ORIGINS: Joi.string().default("http://localhost:5173,http://127.0.0.1:5173"),
  
  MONGODB_URI: Joi.string().description("MongoDB Connection URI").default("mongodb://localhost:27017/doubtsetu"),
  
  JWT_ACCESS_SECRET: Joi.string().min(16).default("doubtsetu_default_dev_jwt_access_secret_key_32_chars"),
  JWT_ACCESS_EXPIRY: Joi.string().default("15m"),
  COOKIE_SECRET: Joi.string().min(16).default("doubtsetu_default_dev_cookie_signing_secret_key"),
  
  GEMINI_API_KEY: Joi.string().allow("").optional().default(""),
  GEMINI_MODEL_SOCRATIC_CHAT: Joi.string().default("gemini-3.8-flash"),
  GEMINI_MODEL_SYLLABUS_PARSER: Joi.string().default("gemini-3.8-flash"),
  GEMINI_MODEL_EMBEDDING: Joi.string().default("gemini-embedding-001"),
  GEMINI_EMBEDDING_DIMENSIONS: Joi.number().default(768),
  
  STORAGE_BUCKET_NAME: Joi.string().allow("").default("doubtsetu-storage"),
  STORAGE_REGION: Joi.string().allow("").default("auto"),
  STORAGE_ACCESS_KEY_ID: Joi.string().allow("").default(""),
  STORAGE_SECRET_ACCESS_KEY: Joi.string().allow("").default(""),
  STORAGE_ENDPOINT: Joi.string().allow("").default(""),
  
  RAZORPAY_KEY_ID: Joi.string().allow("").default(""),
  RAZORPAY_KEY_SECRET: Joi.string().allow("").default(""),
  RAZORPAY_WEBHOOK_SECRET: Joi.string().allow("").default(""),
  
  REDIS_URL: Joi.string().allow("").default("redis://localhost:6379")
}).unknown(true);

const { error, value: envVars } = envSchema.validate(process.env);

if (error) {
  throw new Error(`Environment validation error: ${error.message}`);
}

export const env = {
  nodeEnv: envVars.NODE_ENV,
  isProduction: envVars.NODE_ENV === "production",
  isTest: envVars.NODE_ENV === "test",
  port: envVars.PORT,
  apiPrefix: envVars.API_PREFIX,
  appUrl: envVars.APP_URL,
  allowedOrigins: envVars.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()),
  
  mongoUri: envVars.MONGODB_URI,
  
  jwt: {
    accessSecret: envVars.JWT_ACCESS_SECRET,
    accessExpiry: envVars.JWT_ACCESS_EXPIRY
  },
  cookieSecret: envVars.COOKIE_SECRET,
  
  ai: {
    apiKey: envVars.GEMINI_API_KEY,
    socraticModel: envVars.GEMINI_MODEL_SOCRATIC_CHAT,
    syllabusParserModel: envVars.GEMINI_MODEL_SYLLABUS_PARSER,
    embeddingModel: envVars.GEMINI_MODEL_EMBEDDING,
    embeddingDimensions: envVars.GEMINI_EMBEDDING_DIMENSIONS
  },
  
  storage: {
    bucketName: envVars.STORAGE_BUCKET_NAME,
    region: envVars.STORAGE_REGION,
    accessKeyId: envVars.STORAGE_ACCESS_KEY_ID,
    secretAccessKey: envVars.STORAGE_SECRET_ACCESS_KEY,
    endpoint: envVars.STORAGE_ENDPOINT
  },
  
  razorpay: {
    keyId: envVars.RAZORPAY_KEY_ID,
    keySecret: envVars.RAZORPAY_KEY_SECRET,
    webhookSecret: envVars.RAZORPAY_WEBHOOK_SECRET
  },
  
  redisUrl: envVars.REDIS_URL
};
