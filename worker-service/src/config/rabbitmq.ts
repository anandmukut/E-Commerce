import amqplib, { Channel } from 'amqplib';
import { config } from './env';
import { Logger } from '../utils/logger';

export class WorkerRabbitMQ {
  private connection: any = null;
  private channel: Channel | null = null;

  async init(): Promise<Channel> {
    try {
      Logger.info(`Connecting to RabbitMQ broker at ${config.rabbitmq.url}...`);
      this.connection = await amqplib.connect(config.rabbitmq.url);
      const ch = await this.connection.createChannel();
      this.channel = ch;

      // Configure fair dispatch prefetch
      await ch.prefetch(config.rabbitmq.prefetch);

      // Declare Dead-Letter Exchange (DLX) & DLQ for failed retries
      const dlxExchange = `${config.rabbitmq.exchange}.dlx`;
      await ch.assertExchange(dlxExchange, 'direct', { durable: true });
      await ch.assertQueue('dead_letter_queue', { durable: true });
      await ch.bindQueue('dead_letter_queue', dlxExchange, 'dead.letter');

      // Declare main topic exchange
      await ch.assertExchange(config.rabbitmq.exchange, 'topic', { durable: true });

      // Declare durable ORDER_PLACED queue
      await ch.assertQueue(config.rabbitmq.queues.orderPlaced, {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': dlxExchange,
          'x-dead-letter-routing-key': 'dead.letter',
        },
      });

      // Declare legacy email & invoice queues
      await ch.assertQueue(config.rabbitmq.queues.email, {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': dlxExchange,
          'x-dead-letter-routing-key': 'dead.letter',
        },
      });

      await ch.assertQueue(config.rabbitmq.queues.invoice, {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': dlxExchange,
          'x-dead-letter-routing-key': 'dead.letter',
        },
      });

      // Bind queues
      await ch.bindQueue(config.rabbitmq.queues.orderPlaced, config.rabbitmq.exchange, 'order.placed');
      await ch.bindQueue(config.rabbitmq.queues.orderPlaced, config.rabbitmq.exchange, 'ORDER_PLACED');
      await ch.bindQueue(config.rabbitmq.queues.email, config.rabbitmq.exchange, 'email.*');
      await ch.bindQueue(config.rabbitmq.queues.invoice, config.rabbitmq.exchange, 'invoice.*');

      Logger.info('RabbitMQ connection established and durable queues asserted (ORDER_PLACED, email, invoice)');
      return ch;
    } catch (err: any) {
      Logger.error(`Failed to connect to RabbitMQ: ${err.message}`);
      throw err;
    }
  }

  async close(): Promise<void> {
    try {
      if (this.channel) await this.channel.close();
      if (this.connection) await this.connection.close();
    } catch (e) {
      // ignore
    }
  }
}

export const workerRabbitMQ = new WorkerRabbitMQ();
