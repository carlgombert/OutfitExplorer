import { createClient, type RedisClientType } from "redis";

let redisClient: RedisClientType | null = null;
let redisEnabled = false;

// Set REDIS_DISABLED=true in .env to disable Redis caching while keeping code intact
function isRedisDisabled() {
  return process.env.REDIS_DISABLED === "true";
}

function isRedisConfigured() {
  return !!process.env.REDIS_URL && !isRedisDisabled();
}

export async function initCache() {
  if (isRedisDisabled()) {
    console.log("Redis cache disabled via REDIS_DISABLED=true");
    return;
  }

  if (!isRedisConfigured()) {
    console.log("Redis cache disabled (REDIS_URL not set)");
    return;
  }

  try {
    const isTls = process.env.REDIS_URL?.startsWith("rediss://") || false;
    redisClient = createClient({
      url: process.env.REDIS_URL,
      pingInterval: 30000,
    });

    redisClient.on("error", (err) => {
      console.error("Redis error:", err);
    });

    await redisClient.connect();
    redisEnabled = true;
    console.log("Connected to Redis cache");
  } catch (err) {
    redisEnabled = false;
    redisClient = null;
    console.error("Failed to connect to Redis cache. Continuing without cache.", err);
  }
}

export async function closeCache() {
  if (!redisClient || !redisEnabled) return;
  await redisClient.quit();
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  if (!redisClient || !redisEnabled) return null;

  try {
    const raw = await redisClient.get(key);
    if (!raw) return null;

    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  } catch (err) {
    console.error(`Redis GET error for key ${key}:`, err);
    return null;
  }
}

export async function setCachedJson(key: string, value: unknown, ttlSeconds = 30) {
  if (!redisClient || !redisEnabled) return;
  try {
    await redisClient.set(key, JSON.stringify(value), { EX: ttlSeconds });
  } catch (err) {
    console.error(`Redis SET error for key ${key}:`, err);
  }
}

export async function deleteCacheKey(key: string) {
  if (!redisClient || !redisEnabled) return;
  try {
    await redisClient.del(key);
  } catch (err) {
    console.error(`Redis DEL error for key ${key}:`, err);
  }
}

export async function deleteCacheByPrefix(prefix: string) {
  if (!redisClient || !redisEnabled) return;

  try {
    const keys: string[] = [];
    for await (const key of redisClient.scanIterator({ MATCH: `${prefix}*`, COUNT: 100 })) {
      if (typeof key === "string") {
        keys.push(key);
      } else {
        keys.push(...key);
      }
    }

    if (keys.length > 0) {
      await redisClient.del(keys);
    }
  } catch (err) {
    console.error(`Redis DELETE_BY_PREFIX error for prefix ${prefix}:`, err);
  }
}
