import crypto from 'crypto';
import { getRedisClient } from '../config/redis.js';

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Acquires a distributed TTL lock in Redis using SET NX PX.
 * Returns a unique lock token on success, or null if the lock could not be acquired.
 * If Redis is not configured/connected, returns 'no-redis' so callers can proceed
 * using MongoDB atomic conditional updates as fallback.
 *
 * @param {string} key
 * @param {number} [ttlMs=5000]
 * @param {number} [retries=10]
 * @param {number} [retryDelayMs=50]
 * @returns {Promise<string | null>}
 */
export async function acquireLock(key, ttlMs = 5000, retries = 10, retryDelayMs = 50) {
  const redis = getRedisClient();
  if (!redis) {
    return 'no-redis';
  }

  const token = crypto.randomUUID();

  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const result = await redis.set(key, token, 'PX', ttlMs, 'NX');
      if (result === 'OK') {
        return token;
      }
    } catch {
      return 'no-redis';
    }

    if (attempt < retries - 1) {
      await sleep(retryDelayMs);
    }
  }

  return null;
}

/**
 * Safely releases a distributed lock only if the stored token matches.
 * @param {string} key
 * @param {string | null} token
 * @returns {Promise<boolean>}
 */
export async function releaseLock(key, token) {
  if (!token || token === 'no-redis') {
    return true;
  }

  const redis = getRedisClient();
  if (!redis) {
    return true;
  }

  try {
    const result = await redis.eval(RELEASE_LOCK_LUA, 1, key, token);
    return result === 1;
  } catch {
    return false;
  }
}
