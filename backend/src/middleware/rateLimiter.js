import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { getRedisClient } from '../config/redis.js';

/**
 * Creates a Redis-backed rate limiter when Redis is connected,
 * falling back to express-rate-limit's default memory store otherwise.
 * Lazily initialized on first request so startup Redis connection is ready.
 * Automatically bypassed during automated tests.
 */
export function createRateLimiter({ windowMs = 60_000, max = 30, prefix = 'rl:' } = {}) {
  let limiter = null;

  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test') {
      return next();
    }

    if (!limiter) {
      const redis = getRedisClient();
      const options = {
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          success: false,
          message: 'Too many requests, please try again later.',
        },
      };

      if (redis) {
        options.store = new RedisStore({
          prefix,
          sendCommand: (...args) => redis.call(...args),
        });
      }

      limiter = rateLimit(options);
    }

    return limiter(req, res, next);
  };
}
