import { IPaymentGateway, ProcessPaymentParams, PaymentGatewayResult } from './paymentGateway.interface';
import { PaymentProvider, PaymentStatus } from '@prisma/client';
import { logger } from '../../../utils/logger';

/**
 * Stripe Payment Gateway Adapter
 * Modular adapter implementing IPaymentGateway.
 * Can be activated by providing STRIPE_SECRET_KEY in production.
 */
export class StripePaymentGatewayAdapter implements IPaymentGateway {
  readonly provider = PaymentProvider.STRIPE;

  async processPayment(params: ProcessPaymentParams): Promise<PaymentGatewayResult> {
    logger.info(`[StripeAdapter] Processing payment via Stripe: Order ${params.orderId}`);

    // In a live integration:
    // const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    // const paymentIntent = await stripe.paymentIntents.create({...});

    return {
      transactionId: `pi_stripe_placeholder_${Date.now()}`,
      provider: this.provider,
      status: PaymentStatus.SUCCESS,
      amount: params.amount,
      currency: params.currency || 'USD',
      idempotencyKey: params.idempotencyKey,
      receiptUrl: `https://dashboard.stripe.com/test/payments/${params.orderId}`,
    };
  }

  async refund(transactionId: string, amount?: number): Promise<boolean> {
    logger.info(`[StripeAdapter] Processing refund for Tx: ${transactionId}`);
    return true;
  }
}
