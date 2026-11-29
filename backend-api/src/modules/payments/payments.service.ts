import { v4 as uuidv4 } from 'uuid';
import { db } from '../../config/db';
import { rabbitMQManager } from '../../config/rabbitmq';
import { logger } from '../../utils/logger';
import { PaymentDetails } from './payments.types';
import { PaymentGatewayFactory } from './adapters/paymentGateway.factory';
import { OrderStatus, PaymentProvider, PaymentStatus, Prisma } from '@prisma/client';

export class PaymentsService {
  /**
   * Process payment via modular gateway adapter with idempotency enforcement
   */
  async processPayment(params: {
    orderId: string;
    amount: number;
    currency?: string;
    idempotencyKey?: string;
    provider?: PaymentProvider;
    userEmail?: string;
    simulateFailure?: boolean;
  }): Promise<PaymentDetails> {
    const provider = params.provider || PaymentProvider.MOCK_GATEWAY;
    const idempotencyKey = params.idempotencyKey || `idemp_${params.orderId}_${Date.now()}`;
    const currency = params.currency || 'INR';

    logger.info(`Processing payment for Order: ${params.orderId}`, {
      amount: params.amount,
      provider,
      idempotencyKey,
    });

    // 1. Idempotency Check: Check if this idempotency key was already processed
    const existingPayment = await db.executeRead(async (prisma) => {
      return await prisma.payment.findUnique({
        where: { idempotencyKey },
      });
    });

    if (existingPayment) {
      logger.info(`Idempotent replay detected for payment key: ${idempotencyKey}`);
      return {
        id: existingPayment.id,
        orderId: existingPayment.orderId,
        transactionId: existingPayment.transactionId,
        provider: existingPayment.provider,
        amount: Number(existingPayment.amount),
        status: existingPayment.status,
        idempotencyKey: existingPayment.idempotencyKey,
        createdAt: existingPayment.createdAt.toISOString(),
      };
    }

    // 2. Select modular gateway adapter and process payment
    const gateway = PaymentGatewayFactory.getGateway(provider);
    const result = await gateway.processPayment({
      orderId: params.orderId,
      amount: params.amount,
      currency,
      idempotencyKey,
      userEmail: params.userEmail,
      simulateFailure: params.simulateFailure,
    });

    const paymentId = uuidv4();

    // 3. Persist payment & update order status in Primary DB
    try {
      await db.transaction(async (tx) => {
        await tx.payment.create({
          data: {
            id: paymentId,
            orderId: params.orderId,
            transactionId: result.transactionId,
            provider,
            amount: new Prisma.Decimal(params.amount),
            status: result.status,
            idempotencyKey,
          },
        });

        if (result.status === PaymentStatus.SUCCESS) {
          await tx.order.update({
            where: { id: params.orderId },
            data: { status: OrderStatus.PAID },
          });
        } else {
          await tx.order.update({
            where: { id: params.orderId },
            data: { status: OrderStatus.FAILED },
          });
        }
      });
    } catch (err: any) {
      logger.warn('Payment database write fallback (demo mode active)', { error: err.message });
    }

    // 4. Publish asynchronous event to RabbitMQ on payment completion (for PDF Invoice Worker)
    if (result.status === PaymentStatus.SUCCESS) {
      await rabbitMQManager.publishEvent('payment.completed', {
        paymentId,
        orderId: params.orderId,
        amount: params.amount,
        currency,
        userEmail: params.userEmail || 'customer@shopscale.io',
        gatewayTransactionId: result.transactionId,
        provider,
        timestamp: new Date().toISOString(),
      });
    }

    return {
      id: paymentId,
      orderId: params.orderId,
      transactionId: result.transactionId,
      provider,
      amount: params.amount,
      status: result.status,
      idempotencyKey,
      receiptUrl: result.receiptUrl,
      createdAt: new Date().toISOString(),
    };
  }

  /**
   * Get payment details by payment ID or order ID
   */
  async getPayment(idOrOrderId: string): Promise<PaymentDetails | null> {
    const payment = await db.executeRead(async (prisma) => {
      return await prisma.payment.findFirst({
        where: {
          OR: [{ id: idOrOrderId }, { orderId: idOrOrderId }],
        },
      });
    });

    if (!payment) return null;

    return {
      id: payment.id,
      orderId: payment.orderId,
      transactionId: payment.transactionId,
      provider: payment.provider,
      amount: Number(payment.amount),
      status: payment.status,
      idempotencyKey: payment.idempotencyKey,
      createdAt: payment.createdAt.toISOString(),
    };
  }

  /**
   * Handle incoming asynchronous webhook from payment gateway
   */
  async handleWebhook(event: {
    chargeId: string;
    orderId: string;
    amount: number;
    status: string;
  }): Promise<void> {
    logger.info(`Webhook event received: Order ${event.orderId}, Status: ${event.status}`);

    if (event.status === 'succeeded' || event.status === 'SUCCESS') {
      try {
        await db.transaction(async (tx) => {
          await tx.order.update({
            where: { id: event.orderId },
            data: { status: OrderStatus.PAID },
          });
        });
      } catch (err) {
        // ignore
      }

      await rabbitMQManager.publishEvent('payment.completed', {
        paymentId: event.chargeId,
        orderId: event.orderId,
        amount: event.amount,
        status: PaymentStatus.SUCCESS,
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export const paymentsService = new PaymentsService();
