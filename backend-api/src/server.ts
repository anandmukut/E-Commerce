import { createApp } from './app';
import { config } from './config/env';
import { logger } from './utils/logger';
import { redisManager } from './config/redis';
import { rabbitMQManager } from './config/rabbitmq';
import { db } from './config/db';

const app = createApp();

const startServer = async () => {
  try {
    logger.info(`Starting ${config.serviceName} (${config.instanceId})...`);

    // Warm-up Redis
    await redisManager.connect().catch((err) => {
      logger.warn('Initial Redis connection deferred or failed', { error: err.message });
    });

    // Initialize RabbitMQ topology
    await rabbitMQManager.connect().catch((err) => {
      logger.warn('Initial RabbitMQ connection deferred or failed', { error: err.message });
    });

    const server = app.listen(config.port, () => {
      logger.info(`Server successfully listening on port ${config.port} in ${config.env} mode`);
      logger.info(`Health check available at http://localhost:${config.port}/health`);
      logger.info(`Metrics available at http://localhost:${config.port}/metrics`);
    });

    // Graceful shutdown handling
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal}. Gracefully shutting down...`);
      server.close(async () => {
        logger.info('HTTP server closed.');
        await db.$disconnect();
        await rabbitMQManager.close();
        process.exit(0);
      });

      // Force terminate after 10s timeout
      setTimeout(() => {
        logger.error('Forced shutdown due to timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error: any) {
    logger.error('Failed to start server', { error: error.message, stack: error.stack });
    process.exit(1);
  }
};

startServer();
