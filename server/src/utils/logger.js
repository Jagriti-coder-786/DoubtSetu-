/**
 * Structured Logging Utility
 */
const isTest = process.env.NODE_ENV === "test";

export const logger = {
  info: (msg, meta = {}) => {
    if (!isTest) {
      console.log(`[INFO] ${new Date().toISOString()} - ${msg}`, Object.keys(meta).length ? meta : "");
    }
  },
  warn: (msg, meta = {}) => {
    if (!isTest) {
      console.warn(`[WARN] ${new Date().toISOString()} - ${msg}`, Object.keys(meta).length ? meta : "");
    }
  },
  error: (msg, error = null) => {
    if (!isTest) {
      console.error(`[ERROR] ${new Date().toISOString()} - ${msg}`, error ? error.stack || error : "");
    }
  },
  debug: (msg, meta = {}) => {
    if (!isTest && process.env.NODE_ENV === "development") {
      console.debug(`[DEBUG] ${new Date().toISOString()} - ${msg}`, Object.keys(meta).length ? meta : "");
    }
  }
};
