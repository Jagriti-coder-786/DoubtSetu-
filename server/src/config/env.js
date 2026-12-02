export function getEnv() {
  const originsRaw = process.env.APP_ORIGIN || 'http://localhost:5173';
  const allowedOrigins = originsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    port: Number(process.env.PORT || 4000),
    nodeEnv: process.env.NODE_ENV || 'development',
    isProd: process.env.NODE_ENV === 'production',
    mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/doubtsetu',
    jwtSecret: process.env.JWT_ACCESS_SECRET || 'dev_jwt_secret_change_before_production_use_32',
    cookieSecret: process.env.COOKIE_SECRET || 'dev_cookie_secret_change_before_production_use',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL_SOCRATIC_CHAT || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    geminiSyllabusModel: process.env.GEMINI_MODEL_SYLLABUS_PARSER || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    geminiEmbeddingModel: process.env.GEMINI_MODEL_EMBEDDING || 'gemini-embedding-001',
    geminiEmbeddingDimensions: Number(process.env.GEMINI_EMBEDDING_DIMENSIONS || 768),
    allowedOrigins,
    crossOriginCookies: process.env.CROSS_ORIGIN_COOKIES === 'true',
  };
}
