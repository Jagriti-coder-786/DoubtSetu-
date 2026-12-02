import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { getEnv } from '../config/env.js';

export const fail = (status, message) => Object.assign(new Error(message), { status });

export function str(value, max = 120, min = 1) {
  if (typeof value !== 'string') throw fail(400, 'Invalid input');
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw fail(400, `Input must be between ${min} and ${max} characters.`);
  }
  return trimmed;
}

function isAllowedOrigin(req, origin, allowedOrigins) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  try {
    const parsed = new URL(origin);
    const reqHost = req.get('host');
    return Boolean(reqHost && parsed.host === reqHost);
  } catch {
    return false;
  }
}

export function applySecurityMiddleware(app) {
  const env = getEnv();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      // Allow pdf.js worker blob URLs & inline SVG/Canvas rendering cleanly
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use('/api', (req, res, next) =>
    cors({
      origin(origin, cb) {
        if (isAllowedOrigin(req, origin, env.allowedOrigins)) {
          return cb(null, true);
        }
        return cb(fail(403, 'Origin not allowed'));
      },
      credentials: true,
    })(req, res, next)
  );

  app.use(express.json({ limit: '120kb' }));

  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      limit: 120,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  // Origin check for cookie-authenticated mutating calls
  app.use('/api', (req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin) {
      if (!isAllowedOrigin(req, req.headers.origin, env.allowedOrigins)) {
        return next(fail(403, 'Origin not allowed'));
      }
    }
    next();
  });
}

export function errorHandler(err, req, res, _next) {
  const status =
    err.code === 11000
      ? 409
      : err.name === 'CastError'
        ? 400
        : err.code === 'LIMIT_FILE_SIZE'
          ? 413
          : err.status || 500;

  if (status >= 500) {
    console.error('[DoubtSetu API Error]', err);
  }

  const message =
    status === 500
      ? 'Internal server error. Please try again.'
      : err.code === 11000
        ? 'An account or record with this value already exists.'
        : err.message || 'Request failed';

  res.status(status).json({ error: message });
}
