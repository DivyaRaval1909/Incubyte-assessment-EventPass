import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { initRedis, closeRedis } from './config/redis.js';

async function startServer() {
  await connectDB(env.mongodbUri);
  console.log('[MongoDB] Connected successfully');

  const redis = initRedis(env.redisUrl);
  if (redis) {
    try {
      await redis.connect();
      console.log('[Redis] Connected successfully');
    } catch (err) {
      console.warn('[Redis] Could not connect on startup, falling back to DB-only mode:', err.message);
      await closeRedis();
    }
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[Server] Running in ${env.nodeEnv} mode on port ${env.port}`);
  });

  const shutdown = async () => {
    console.log('\n[Server] Shutting down gracefully...');
    server.close(async () => {
      await closeRedis();
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('[Server] Failed to start:', err);
  process.exit(1);
});
