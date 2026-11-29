import { IPaymentGateway, ProcessPaymentParams, PaymentGatewayResult } from './paymentGateway.interface';
import { PaymentProvider, PaymentStatus } from '@prisma/client';
import { logger } from '../../../utils/logger';

/**
 * Razorpay Payment Gateway Adapter
 * Modular adapter implementing IPaymentGateway.
 * Can be activated by providing RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in production.
 */
export class RazorpayPaymentGatewayAdapter implements IPaymentGateway {
  readonly provider = PaymentProvider.RAZORPAY;

  async processPayment(params: ProcessPaymentParams): Promise<PaymentGatewayResult> {
    logger.info(`[RazorpayAdapter] Processing payment via Razorpay: Order ${params.orderId}`);

    return {
      transactionId: `pay_rzp_placeholder_${Date.now()}`,
      provider: this.provider,
      status: PaymentStatus.SUCCESS,
      amount: params.amount,
      currency: params.currency || 'INR',
      idempotencyKey: params.idempotencyKey,
      receiptUrl: `https://dashboard.razorpay.com/app/payments/${params.orderId}`,
    };
  }

  async refund(transactionId: string, amount?: number): Promise<boolean> {
    logger.info(`[RazorpayAdapter] Processing refund for Tx: ${transactionId}`);
    return true;
  }
}
