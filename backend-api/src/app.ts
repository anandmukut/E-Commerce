import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config/env';
import { db } from './config/db';
import { redisManager } from './config/redis';
import { metricsMiddleware, getMetrics } from './middlewares/metrics.middleware';
import { createRateLimiter } from './middlewares/rateLimiter.middleware';
import { errorHandler } from './middlewares/errorHandler.middleware';
import apiRouter from './routes';

export const createApp = (): Application => {
  const app = express();

  // Security and core middleware
  app.use(helmet());
  app.use(cors({ origin: '*' }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Logging
  app.use(morgan(':method :url :status :res[content-length] - :response-time ms'));

  // Prometheus Metrics tracking
  app.use(metricsMiddleware);

  // Prometheus Scrape Endpoint
  app.get('/metrics', getMetrics);

  // Deep Healthcheck endpoint (Supports both /health and /api/v1/health)
  const healthHandler = async (_req: Request, res: Response) => {
    const dbStatus = await db.healthCheck();
    const redisAlive = await redisManager.ping();

    const healthy = dbStatus.primary && redisAlive;
    const statusCode = healthy ? 200 : 503;

    res.status(statusCode).json({
      status: healthy ? 'healthy' : 'degraded',
      instanceId: config.instanceId,
      timestamp: new Date().toISOString(),
      dependencies: {
        postgresPrimary: dbStatus.primary ? 'connected' : 'disconnected',
        postgresReplica: dbStatus.replica ? 'connected' : 'disconnected',
        redis: redisAlive ? 'connected' : 'disconnected',
      },
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  // Global distributed rate limiting (100 req / minute per IP)
  app.use('/api', createRateLimiter({ windowSeconds: 60, maxRequests: 100 }));

  // API Domain Routes
  app.use('/api/v1', apiRouter);

  // Fallback 404
  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      message: 'Resource not found',
      instanceId: config.instanceId,
    });
  });

  // Global Error Handler
  app.use(errorHandler);

  return app;
};
