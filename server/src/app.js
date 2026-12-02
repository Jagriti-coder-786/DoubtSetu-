import express from 'express';
import mongoose from 'mongoose';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applySecurityMiddleware, errorHandler } from './middleware/security.js';
import { authRouter } from './routes/auth.js';
import { documentsRouter } from './routes/documents.js';
import { masteryRouter } from './routes/mastery.js';
import { recallRouter } from './routes/recall.js';
import { studyRouter } from './routes/study.js';

export function createApp() {
  const app = express();

  applySecurityMiddleware(app);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      db: mongoose.connection.readyState === 1,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', authRouter);
  app.use('/api', documentsRouter);
  app.use('/api', studyRouter);
  app.use('/api', recallRouter);
  app.use('/api', masteryRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  const distDir = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  if (existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/.*/, (_req, res) => {
      res.sendFile(resolve(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
