import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { getRedisClient } from '../config/redis.js';

/**
 * Creates a Redis-backed rate limiter when Redis is available,
 * falling back to express-rate-limit's default memory store otherwise.
 * Automatically bypassed during automated tests.
 */
export function createRateLimiter({ windowMs = 60_000, max = 30, prefix = 'rl:' } = {}) {
  const redis = getRedisClient();

  const options = {
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: {
      success: false,
      message: 'Too many requests, please try again later.',
    },
  };

  if (redis && process.env.NODE_ENV !== 'test') {
    options.store = new RedisStore({
      prefix,
      sendCommand: (...args) => redis.call(...args),
    });
  }

  return rateLimit(options);
}
