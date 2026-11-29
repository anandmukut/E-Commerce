import Redis from 'ioredis';
import { config } from './env';
import { logger } from '../utils/logger';
import { redisCacheHitsTotal, redisCacheMissesTotal } from '../middlewares/metrics.middleware';

class RedisManager {
  private client: Redis | null = null;

  public getClient(): Redis {
    if (!this.client) {
      this.client = new Redis({
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password,
        retryStrategy: (times) => {
          const delay = Math.min(times * 50, 2000);
          logger.warn(`Redis reconnecting attempt ${times} in ${delay}ms`);
          return delay;
        },
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        lazyConnect: true,
      });

      this.client.on('connect', () => {
        logger.info('Redis client connected successfully');
      });

      this.client.on('error', (err) => {
        logger.error(`Redis connection error: ${err.message}`);
      });
    }

    return this.client;
  }

  public async connect(): Promise<void> {
    const client = this.getClient();
    if (client.status === 'wait') {
      await client.connect();
    }
  }

  public async ping(): Promise<boolean> {
    try {
      const res = await this.getClient().ping();
      return res === 'PONG';
    } catch {
      return false;
    }
  }

  // ==========================================================================
  // Basic Key-Value Operations
  // ==========================================================================

  public async get<T>(key: string): Promise<T | null> {
    try {
      const data = await this.getClient().get(key);
      if (!data) return null;
      try {
        return JSON.parse(data) as T;
      } catch {
        return data as unknown as T;
      }
    } catch (err: any) {
      logger.error(`Redis GET error for key ${key}`, { error: err.message });
      return null;
    }
  }

  public async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    try {
      const str = typeof value === 'string' ? value : JSON.stringify(value);
      if (ttlSeconds && ttlSeconds > 0) {
        await this.getClient().set(key, str, 'EX', ttlSeconds);
      } else {
        await this.getClient().set(key, str);
      }
    } catch (err: any) {
      logger.error(`Redis SET error for key ${key}`, { error: err.message });
    }
  }

  public async del(key: string): Promise<number> {
    try {
      return await this.getClient().del(key);
    } catch (err: any) {
      logger.error(`Redis DEL error for key ${key}`, { error: err.message });
      return 0;
    }
  }

  public async exists(key: string): Promise<boolean> {
    try {
      const res = await this.getClient().exists(key);
      return res === 1;
    } catch {
      return false;
    }
  }

  public async expire(key: string, seconds: number): Promise<boolean> {
    try {
      const res = await this.getClient().expire(key, seconds);
      return res === 1;
    } catch (err: any) {
      logger.error(`Redis EXPIRE error for key ${key}`, { error: err.message });
      return false;
    }
  }

  public async ttl(key: string): Promise<number> {
    try {
      return await this.getClient().ttl(key);
    } catch {
      return -2;
    }
  }

  /**
   * Non-blocking key deletion by pattern using SCAN
   */
  public async delByPattern(pattern: string): Promise<number> {
    const redis = this.getClient();
    let cursor = '0';
    let totalDeleted = 0;

    try {
      do {
        const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          const deleted = await redis.del(...keys);
          totalDeleted += deleted;
        }
      } while (cursor !== '0');

      if (totalDeleted > 0) {
        logger.debug(`Invalidated ${totalDeleted} keys matching pattern: ${pattern}`);
      }
    } catch (err: any) {
      logger.error(`Redis delByPattern error for ${pattern}`, { error: err.message });
    }

    return totalDeleted;
  }

  // ==========================================================================
  // Hash Operations (for Shopping Carts, User Sessions)
  // ==========================================================================

  public async hget<T>(key: string, field: string): Promise<T | null> {
    try {
      const data = await this.getClient().hget(key, field);
      if (!data) return null;
      try {
        return JSON.parse(data) as T;
      } catch {
        return data as unknown as T;
      }
    } catch (err: any) {
      logger.error(`Redis HGET error for ${key} field ${field}`, { error: err.message });
      return null;
    }
  }

  public async hset(key: string, field: string, value: any): Promise<number> {
    try {
      const str = typeof value === 'string' ? value : JSON.stringify(value);
      return await this.getClient().hset(key, field, str);
    } catch (err: any) {
      logger.error(`Redis HSET error for ${key} field ${field}`, { error: err.message });
      return 0;
    }
  }

  public async hdel(key: string, field: string): Promise<number> {
    try {
      return await this.getClient().hdel(key, field);
    } catch (err: any) {
      logger.error(`Redis HDEL error for ${key} field ${field}`, { error: err.message });
      return 0;
    }
  }

  public async hgetall<T = any>(key: string): Promise<Record<string, T>> {
    try {
      const raw = await this.getClient().hgetall(key);
      const result: Record<string, T> = {};
      for (const [field, val] of Object.entries(raw)) {
        try {
          result[field] = JSON.parse(val);
        } catch {
          result[field] = val as unknown as T;
        }
      }
      return result;
    } catch (err: any) {
      logger.error(`Redis HGETALL error for ${key}`, { error: err.message });
      return {};
    }
  }

  public async hlen(key: string): Promise<number> {
    try {
      return await this.getClient().hlen(key);
    } catch {
      return 0;
    }
  }
}

export const redisManager = new RedisManager();

/**
 * High-Level Cache Service
 * Implements Cache-Aside pattern with TTL and pattern-based invalidation.
 */
export class CacheService {
  /**
   * Cache-Aside get or set helper:
   * Returns cached value if present; otherwise calls fetcher, stores result in Redis with TTL, and returns it.
   */
  public static async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlSeconds: number = 300
  ): Promise<T> {
    const keyType = key.split(':')[0] || 'general';
    const cached = await redisManager.get<T>(key);
    if (cached !== null && cached !== undefined) {
      redisCacheHitsTotal.inc({ cache_key_type: keyType });
      logger.debug(`[Cache-HIT] ${key}`);
      return cached;
    }

    redisCacheMissesTotal.inc({ cache_key_type: keyType });
    logger.debug(`[Cache-MISS] ${key}`);
    const freshData = await fetcher();

    if (freshData !== null && freshData !== undefined) {
      await redisManager.set(key, freshData, ttlSeconds);
    }

    return freshData;
  }

  public static async invalidate(key: string): Promise<void> {
    await redisManager.del(key);
    logger.debug(`[Cache-INVALIDATE] ${key}`);
  }

  public static async invalidatePattern(pattern: string): Promise<number> {
    const count = await redisManager.delByPattern(pattern);
    logger.debug(`[Cache-INVALIDATE-PATTERN] ${pattern} (${count} keys)`);
    return count;
  }
}
