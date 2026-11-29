import { Channel, ConsumeMessage } from 'amqplib';
import { emailService } from '../services/emailService';
import { Logger } from '../utils/logger';

export const startEmailConsumer = async (channel: Channel, queueName: string): Promise<void> => {
  Logger.info(`Subscribing to email queue: ${queueName}`);

  await channel.consume(
    queueName,
    async (msg: ConsumeMessage | null) => {
      if (!msg) return;

      try {
        const content = JSON.parse(msg.content.toString());
        Logger.info(`[EmailConsumer] Received event: ${msg.fields.routingKey}`, {
          orderId: content.orderId,
          recipient: content.userEmail,
        });

        await emailService.sendOrderConfirmationEmail({
          orderId: content.orderId,
          userEmail: content.userEmail || 'customer@shopscale.io',
          totalAmount: content.totalAmount || 0,
          items: content.items || [],
          shippingAddress: content.shippingAddress || 'N/A',
        });

        channel.ack(msg);
      } catch (err: any) {
        Logger.error('[EmailConsumer] Failed to process message', {
          error: err.message,
          routingKey: msg.fields.routingKey,
        });
        // Reject message and do not requeue if unrecoverable (sends to DLX if configured)
        channel.nack(msg, false, false);
      }
    },
    { noAck: false }
  );
};
