import { v4 as uuidv4 } from 'uuid';
import { redisManager } from '../config/redis';
import { logger } from './logger';

export class DistributedLock {
  private resource: string;
  private ttlMs: number;
  private lockValue: string;
  private acquired: boolean = false;

  constructor(resource: string, ttlMs: number = 5000) {
    this.resource = resource.startsWith('lock:') ? resource : `lock:${resource}`;
    this.ttlMs = ttlMs;
    this.lockValue = uuidv4();
  }

  /**
   * Attempt to acquire lock with retry logic
   */
  public async acquire(retries = 3, retryDelayMs = 150): Promise<boolean> {
    const redis = redisManager.getClient();

    for (let i = 0; i < retries; i++) {
      // SET key value PX ttl NX
      const result = await redis.set(
        this.resource,
        this.lockValue,
        'PX',
        this.ttlMs,
        'NX'
      );

      if (result === 'OK') {
        this.acquired = true;
        logger.debug(`Acquired lock for resource: ${this.resource}`);
        return true;
      }

      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }

    logger.warn(`Failed to acquire lock for resource: ${this.resource} after ${retries} retries`);
    return false;
  }

  /**
   * Release lock safely using Lua script to guarantee only the owner releases it
   */
  public async release(): Promise<boolean> {
    if (!this.acquired) return false;

    const redis = redisManager.getClient();
    // Lua script: if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end
    const luaScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;

    try {
      const result = await redis.eval(luaScript, 1, this.resource, this.lockValue);
      this.acquired = false;
      return result === 1;
    } catch (err: any) {
      logger.error(`Error releasing lock ${this.resource}`, { error: err.message });
      return false;
    }
  }

  /**
   * Wrap an async critical section within the distributed lock
   */
  public static async runWithLock<T>(
    resource: string,
    action: () => Promise<T>,
    ttlMs = 5000,
    retries = 3
  ): Promise<T> {
    const lock = new DistributedLock(resource, ttlMs);
    const hasLock = await lock.acquire(retries);

    if (!hasLock) {
      throw new Error(`Could not acquire distributed lock for resource: ${resource}. Please try again.`);
    }

    try {
      return await action();
    } finally {
      await lock.release();
    }
  }
}
