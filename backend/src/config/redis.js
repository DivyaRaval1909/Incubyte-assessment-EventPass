import Redis from 'ioredis';
import { env } from './env.js';

let redisClient = null;

/**
 * Initializes and returns the singleton Redis client.
 * Returns null if Redis cannot be initialized.
 * @param {string} [url]
 * @returns {import('ioredis').default | null}
 */
export function initRedis(url = env.redisUrl) {
  if (redisClient) {
    return redisClient;
  }

  if (!url) {
    return null;
  }

  const isTls = url.startsWith('rediss://');

  const client = new Redis(url, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: true,
    ...(isTls ? { tls: { rejectUnauthorized: false } } : {}),
    retryStrategy(times) {
      if (times > 5) {
        return null; // Stop retrying after 5 attempts
      }
      return Math.min(times * 200, 2000);
    },
  });

  client.on('error', (err) => {
    if (env.nodeEnv !== 'test') {
      console.error('[Redis] Connection error:', err.message);
    }
  });

  redisClient = client;
  return redisClient;
}

/**
 * Returns the active Redis client (if initialized).
 * @returns {import('ioredis').default | null}
 */
export function getRedisClient() {
  if (!redisClient) return null;
  if (env.nodeEnv === 'test' || process.env.NODE_ENV === 'test') {
    return redisClient;
  }
  return redisClient.status === 'ready' ? redisClient : null;
}

/**
 * Allows injecting a mock or custom Redis client (used in automated tests).
 * @param {import('ioredis').default | null} client
 */
export function setRedisClient(client) {
  redisClient = client;
}

/**
 * Gracefully disconnects the active Redis client.
 */
export async function closeRedis() {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch {
      redisClient.disconnect();
    }
    redisClient = null;
  }
}
