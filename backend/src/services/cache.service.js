import { getRedisClient } from '../config/redis.js';

const DEFAULT_TTL_SECONDS = 60;

/**
 * Retrieves and parses a JSON value from Redis cache.
 * Fails gracefully (returns null) if Redis is unavailable.
 * @param {string} key
 * @returns {Promise<any | null>}
 */
export async function getCache(key) {
  const redis = getRedisClient();
  if (!redis) return null;

  try {
    const raw = await redis.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Stores a JSON-serializable value in Redis with a TTL.
 * @param {string} key
 * @param {any} value
 * @param {number} [ttlSeconds]
 */
export async function setCache(key, value, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const redis = getRedisClient();
  if (!redis) return;

  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Cache write failures must not break primary API flow
  }
}

/**
 * Invalidates all Redis keys matching a given pattern (e.g., 'events:upcoming:*').
 * @param {string} pattern
 */
export async function invalidateCachePattern(pattern) {
  const redis = getRedisClient();
  if (!redis) return;

  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch {
    // Ignore cache invalidation errors if Redis is offline
  }
}
