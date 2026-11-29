import { Request, Response, NextFunction } from 'express';
import { redisManager } from '../config/redis';
import { ResponseUtil } from '../utils/apiResponse';
import { logger } from '../utils/logger';

interface RateLimitOptions {
  windowSeconds?: number;
  maxRequests?: number;
}

export const createRateLimiter = (options: RateLimitOptions = {}) => {
  const windowSeconds = options.windowSeconds || 60;
  const maxRequests = options.maxRequests || 100;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const key = `ratelimit:${clientIp}:${Math.floor(Date.now() / (windowSeconds * 1000))}`;

      const redis = redisManager.getClient();
      const current = await redis.incr(key);

      if (current === 1) {
        await redis.expire(key, windowSeconds);
      }

      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - current));

      if (current > maxRequests) {
        logger.warn(`Rate limit exceeded for IP: ${clientIp}`);
        ResponseUtil.error(
          res,
          `Too many requests. Limit is ${maxRequests} requests per ${windowSeconds}s.`,
          429
        );
        return;
      }

      next();
    } catch (err: any) {
      // In case Redis is down, fail open but log
      logger.error('Rate limiter error, failing open', { error: err.message });
      next();
    }
  };
};
