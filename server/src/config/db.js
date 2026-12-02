import mongoose from 'mongoose';

let connected = false;

export async function connectDB(uri) {
  if (connected && mongoose.connection.readyState === 1) return mongoose.connection;
  await mongoose.connect(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 12000,
  });
  connected = true;
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    connected = false;
  }
}

export async function withOptionalTransaction(fn) {
  const topologyType = mongoose.connection?.client?.topology?.description?.type;
  const supportsTx = topologyType && topologyType !== 'Single' && topologyType !== 'Unknown';
  if (!supportsTx) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let output;
    await session.withTransaction(async () => {
      output = await fn(session);
    });
    return output;
  } catch (err) {
    // Fallback cleanly if server rejects transactions (e.g., standalone instance)
    if (String(err?.message || '').includes('Transaction numbers are only allowed')) {
      return fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
