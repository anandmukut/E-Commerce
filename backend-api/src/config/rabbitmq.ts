import amqplib, { Channel } from 'amqplib';
import { config } from './env';
import { logger } from '../utils/logger';

export interface OrderPlacedEventPayload {
  orderId: string;
  userEmail: string;
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    priceAtPurchase: number;
  }>;
  totalAmount: number;
  transactionId: string;
  shippingAddress?: any;
  timestamp?: string;
}

class RabbitMQManager {
  private connection: any = null;
  private channel: Channel | null = null;

  public async connect(): Promise<Channel> {
    if (this.channel) {
      return this.channel;
    }

    try {
      this.connection = await amqplib.connect(config.rabbitmq.url);
      const ch = await this.connection.createChannel();
      this.channel = ch;

      this.connection.on('error', (err: any) => {
        logger.error('RabbitMQ connection error', { error: err.message });
      });

      this.connection.on('close', () => {
        logger.warn('RabbitMQ connection closed, will attempt to reconnect');
        this.channel = null;
        this.connection = null;
      });

      // Declare Dead-Letter Exchange (DLX) & DLQ
      const dlxExchange = `${config.rabbitmq.exchange}.dlx`;
      await ch.assertExchange(dlxExchange, 'direct', { durable: true });
      await ch.assertQueue('dead_letter_queue', { durable: true });
      await ch.bindQueue('dead_letter_queue', dlxExchange, 'dead.letter');

      // Declare main topic exchange
      await ch.assertExchange(config.rabbitmq.exchange, 'topic', { durable: true });

      // Declare durable ORDER_PLACED queue with DLX bindings
      await ch.assertQueue(config.rabbitmq.queues.orderPlaced, {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': dlxExchange,
          'x-dead-letter-routing-key': 'dead.letter',
        },
      });

      // Declare email & invoice queues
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

      // Bind queues to exchange
      await ch.bindQueue(config.rabbitmq.queues.orderPlaced, config.rabbitmq.exchange, 'order.placed');
      await ch.bindQueue(config.rabbitmq.queues.orderPlaced, config.rabbitmq.exchange, 'ORDER_PLACED');
      await ch.bindQueue(config.rabbitmq.queues.email, config.rabbitmq.exchange, 'order.placed');
      await ch.bindQueue(config.rabbitmq.queues.email, config.rabbitmq.exchange, 'email.*');
      await ch.bindQueue(config.rabbitmq.queues.invoice, config.rabbitmq.exchange, 'invoice.*');
      await ch.bindQueue(config.rabbitmq.queues.invoice, config.rabbitmq.exchange, 'payment.completed');

      logger.info('RabbitMQ connected and durable queues initialized (ORDER_PLACED, email, invoice)');
      return ch;
    } catch (err: any) {
      logger.error('Failed to connect to RabbitMQ', { error: err.message });
      throw err;
    }
  }

  /**
   * Publish ORDER_PLACED event immediately after checkout transaction commits
   */
  public async publishOrderPlaced(payload: OrderPlacedEventPayload): Promise<boolean> {
    try {
      const channel = await this.connect();
      const eventMessage = {
        eventType: 'ORDER_PLACED',
        orderId: payload.orderId,
        userEmail: payload.userEmail,
        items: payload.items,
        totalAmount: payload.totalAmount,
        transactionId: payload.transactionId,
        shippingAddress: payload.shippingAddress,
        timestamp: payload.timestamp || new Date().toISOString(),
        producerInstance: config.instanceId,
      };

      const messageBuffer = Buffer.from(JSON.stringify(eventMessage));

      // Publish with persistent message delivery mode to durable exchange with 'order.placed' routing key
      const sent = channel.publish(config.rabbitmq.exchange, 'order.placed', messageBuffer, {
        persistent: true,
        contentType: 'application/json',
        headers: {
          'x-event-type': 'ORDER_PLACED',
          'x-producer': config.instanceId,
        },
      });

      logger.info(`[EventBus] Published 'ORDER_PLACED' event for Order: ${payload.orderId}`, {
        orderId: payload.orderId,
        recipient: payload.userEmail,
        totalAmount: payload.totalAmount,
        transactionId: payload.transactionId,
      });

      return sent;
    } catch (err: any) {
      logger.error(`Failed to publish ORDER_PLACED event for Order: ${payload.orderId}`, { error: err.message });
      return false;
    }
  }

  public async publishEvent(routingKey: string, payload: any): Promise<boolean> {
    try {
      const channel = await this.connect();
      const messageBuffer = Buffer.from(JSON.stringify({
        ...payload,
        publishedAt: new Date().toISOString(),
        producerInstance: config.instanceId,
      }));

      const sent = channel.publish(config.rabbitmq.exchange, routingKey, messageBuffer, {
        persistent: true,
        contentType: 'application/json',
      });

      logger.info(`Published event: ${routingKey}`, { routingKey });
      return sent;
    } catch (err: any) {
      logger.error(`Error publishing event ${routingKey}`, { error: err.message });
      return false;
    }
  }

  public async close(): Promise<void> {
    try {
      if (this.channel) await this.channel.close();
      if (this.connection) await this.connection.close();
    } catch (e) {
      // ignore
    }
  }
}

export const rabbitMQManager = new RabbitMQManager();
