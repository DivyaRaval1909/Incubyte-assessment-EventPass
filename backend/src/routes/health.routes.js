import { Router } from 'express';
import mongoose from 'mongoose';
import { getRedisClient } from '../config/redis.js';

const router = Router();

router.get('/', async (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const redis = getRedisClient();
  let redisStatus = 'disconnected';

  if (redis) {
    try {
      const pong = await redis.ping();
      redisStatus = pong === 'PONG' ? 'connected' : 'degraded';
    } catch {
      redisStatus = 'disconnected';
    }
  }

  res.status(200).json({
    success: true,
    status: 'ok',
    database: dbReady ? 'connected' : 'disconnected',
    redis: redisStatus,
  });
});

export default router;
