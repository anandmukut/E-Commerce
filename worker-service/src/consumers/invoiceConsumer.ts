import { Channel, ConsumeMessage } from 'amqplib';
import { invoiceService } from '../services/invoiceService';
import { Logger } from '../utils/logger';

export const startInvoiceConsumer = async (channel: Channel, queueName: string): Promise<void> => {
  Logger.info(`Subscribing to invoice queue: ${queueName}`);

  await channel.consume(
    queueName,
    async (msg: ConsumeMessage | null) => {
      if (!msg) return;

      try {
        const content = JSON.parse(msg.content.toString());
        Logger.info(`[InvoiceConsumer] Received event: ${msg.fields.routingKey}`, {
          orderId: content.orderId,
          paymentId: content.paymentId,
        });

        await invoiceService.generateInvoicePdf({
          paymentId: content.paymentId,
          orderId: content.orderId,
          amount: content.amount,
          currency: content.currency || 'USD',
          userEmail: content.userEmail || 'customer@shopscale.io',
          gatewayTransactionId: content.gatewayTransactionId,
        });

        channel.ack(msg);
      } catch (err: any) {
        Logger.error('[InvoiceConsumer] Failed to process message', {
          error: err.message,
          routingKey: msg.fields.routingKey,
        });
        channel.nack(msg, false, false);
      }
    },
    { noAck: false }
  );
};
