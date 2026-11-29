import { Channel, ConsumeMessage } from 'amqplib';
import { Logger } from '../utils/logger';
import { config } from '../config/env';
import { InvoiceGenerator, OrderPlacedPayload } from '../services/invoiceGenerator';
import { NotificationService } from '../services/notificationService';
import { workerJobsProcessedTotal, workerJobDurationSeconds } from '../utils/metrics';

const MAX_RETRIES = 3;

/**
 * Consumer for the ORDER_PLACED queue
 * Processes invoice generation and email notifications with manual ack/nack and dead-letter handling
 */
export const startOrderPlacedConsumer = async (channel: Channel, queueName: string): Promise<void> => {
  Logger.info(`[OrderPlacedConsumer] Subscribing to queue: ${queueName} with manual ack and DLQ retry handling`);

  await channel.consume(
    queueName,
    async (msg: ConsumeMessage | null) => {
      if (!msg) return;

      const messageId = msg.properties.messageId || `msg_${Date.now()}`;
      const headers = msg.properties.headers || {};
      const retryCount = Number(headers['x-retry-count'] || 0);

      let payload: OrderPlacedPayload;
      try {
        payload = JSON.parse(msg.content.toString());
      } catch (parseErr: any) {
        Logger.error(`[OrderPlacedConsumer] Corrupted non-JSON message received. Rejecting to DLQ: ${parseErr.message}`);
        // Malformed messages are poisoned; route directly to dead-letter exchange
        channel.nack(msg, false, false);
        return;
      }

      Logger.info(`[OrderPlacedConsumer] Received ORDER_PLACED event for Order: ${payload.orderId}`, {
        orderId: payload.orderId,
        recipient: payload.userEmail,
        totalAmount: payload.totalAmount,
        transactionId: payload.transactionId,
        retryAttempt: retryCount,
      });

      const jobTimer = process.hrtime();
      try {
        // Step 1: Background Processor #1 - Formatted HTML/PDF Invoice Receipt
        const invoice = await InvoiceGenerator.generateInvoiceReceipt(payload);

        // Step 2: Background Processor #2 - Nodemailer Order Confirmation with invoice attached
        const notification = await NotificationService.sendOrderConfirmation(payload, invoice);

        const elapsed = process.hrtime(jobTimer);
        const durationSeconds = elapsed[0] + elapsed[1] / 1e9;
        workerJobsProcessedTotal.inc({ queue: 'ORDER_PLACED', status: 'success' });
        workerJobDurationSeconds.observe({ queue: 'ORDER_PLACED' }, durationSeconds);

        Logger.info(`[OrderPlacedConsumer] Successfully processed Order: ${payload.orderId}`, {
          orderId: payload.orderId,
          invoiceId: invoice.invoiceId,
          emailMessageId: notification.messageId,
        });

        // Manual positive acknowledgment on complete success
        channel.ack(msg);
      } catch (err: any) {
        workerJobsProcessedTotal.inc({
          queue: 'ORDER_PLACED',
          status: retryCount < MAX_RETRIES ? 'retry' : 'dead_letter',
        });
        Logger.error(`[OrderPlacedConsumer] Processing error for Order: ${payload.orderId}: ${err.message}`, {
          error: err.stack,
          currentRetry: retryCount,
        });

        if (retryCount < MAX_RETRIES) {
          const nextRetry = retryCount + 1;
          const delayMs = Math.min(1000 * Math.pow(2, retryCount), 10000); // Exponential backoff: 1s, 2s, 4s...
          Logger.warn(`[OrderPlacedConsumer] Scheduling retry ${nextRetry}/${MAX_RETRIES} in ${delayMs}ms for Order: ${payload.orderId}`);

          setTimeout(() => {
            try {
              channel.publish(config.rabbitmq.exchange, 'order.placed', msg.content, {
                persistent: true,
                contentType: 'application/json',
                headers: {
                  ...headers,
                  'x-retry-count': nextRetry,
                  'x-last-error': err.message,
                },
              });
            } catch (pubErr: any) {
              Logger.error(`[OrderPlacedConsumer] Failed to republish message for retry: ${pubErr.message}`);
            }
          }, delayMs);

          // Acknowledge original so it doesn't block unacked queue
          channel.ack(msg);
        } else {
          // Exceeded retry limit -> NACK without requeue, pushing into Dead-Letter Exchange (DLQ)
          Logger.error(`[OrderPlacedConsumer] Exceeded maximum retries (${MAX_RETRIES}) for Order: ${payload.orderId}. Routing message to Dead-Letter Queue (DLQ).`);
          channel.nack(msg, false, false);
        }
      }
    },
    { noAck: false }
  );
};
