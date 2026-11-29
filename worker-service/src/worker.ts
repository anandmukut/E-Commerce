import { workerRabbitMQ } from './config/rabbitmq';
import { config } from './config/env';
import { startOrderPlacedConsumer } from './consumers/orderPlacedConsumer';
import { startEmailConsumer } from './consumers/emailConsumer';
import { startInvoiceConsumer } from './consumers/invoiceConsumer';
import { Logger } from './utils/logger';
import { startMetricsServer } from './utils/metrics';

const startWorker = async (retryCount = 0) => {
  try {
    Logger.info(`Starting ShopScale Worker Service [${config.workerName}]...`);

    // Start Prometheus metrics endpoint on port 9102
    const metricsServer = startMetricsServer(9102);

    const channel = await workerRabbitMQ.init();

    // Register event-driven consumers
    await startOrderPlacedConsumer(channel, config.rabbitmq.queues.orderPlaced);
    await startEmailConsumer(channel, config.rabbitmq.queues.email);
    await startInvoiceConsumer(channel, config.rabbitmq.queues.invoice);

    Logger.info('All worker consumers successfully registered and listening for jobs.');

    const shutdown = async (signal: string) => {
      Logger.info(`Received ${signal}. Shutting down worker gracefully...`);
      metricsServer.close();
      await workerRabbitMQ.close();
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err: any) {
    const delay = Math.min(5000 * (retryCount + 1), 30000);
    Logger.warn(`Worker boot failed: ${err.message}. Retrying in ${delay / 1000}s...`);
    setTimeout(() => startWorker(retryCount + 1), delay);
  }
};

startWorker();
