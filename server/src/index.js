import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { getEnv } from './config/env.js';

const env = getEnv();
const app = createApp();

await connectDB(env.mongodbUri);
const server = app.listen(env.port, () => {
  console.log(`DoubtSetu API listening on http://localhost:${env.port}`);
});

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await disconnectDB();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
