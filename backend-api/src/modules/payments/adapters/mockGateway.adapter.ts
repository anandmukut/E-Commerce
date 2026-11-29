import { v4 as uuidv4 } from 'uuid';
import { IPaymentGateway, ProcessPaymentParams, PaymentGatewayResult } from './paymentGateway.interface';
import { config } from '../../../config/env';
import { logger } from '../../../utils/logger';
import { PaymentProvider, PaymentStatus } from '@prisma/client';

export class MockPaymentGatewayAdapter implements IPaymentGateway {
  readonly provider = PaymentProvider.MOCK_GATEWAY;

  async processPayment(params: ProcessPaymentParams): Promise<PaymentGatewayResult> {
    const currency = params.currency || 'INR';
    logger.info(`[MockGatewayAdapter] Forwarding charge request for Order: ${params.orderId}`, {
      amount: params.amount,
      idempotencyKey: params.idempotencyKey,
    });

    try {
      const response = await fetch(`${config.payment.mockServiceUrl}/v1/charges`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.payment.apiKey}`,
          'Idempotency-Key': params.idempotencyKey,
        },
        body: JSON.stringify({
          orderId: params.orderId,
          amount: params.amount,
          currency,
          idempotencyKey: params.idempotencyKey,
          simulateFailure: params.simulateFailure,
        }),
      });

      const data: any = await response.json();

      if (response.ok && data.status === 'SUCCESS') {
        return {
          transactionId: data.transactionId || `tx_mock_${uuidv4().substring(0, 16)}`,
          provider: this.provider,
          status: PaymentStatus.SUCCESS,
          amount: params.amount,
          currency,
          idempotencyKey: params.idempotencyKey,
          receiptUrl: data.receiptUrl,
          rawResponse: data,
        };
      }

      logger.warn(`[MockGatewayAdapter] Payment gateway rejected transaction: ${data.errorMessage || 'Declined'}`);
      return {
        transactionId: data.transactionId || `tx_failed_${uuidv4().substring(0, 12)}`,
        provider: this.provider,
        status: PaymentStatus.FAILED,
        amount: params.amount,
        currency,
        idempotencyKey: params.idempotencyKey,
        errorMessage: data.errorMessage || 'Payment was declined by gateway',
        rawResponse: data,
      };
    } catch (err: any) {
      logger.warn(`[MockGatewayAdapter] Mock gateway service unreachable, executing self-contained fallback: ${err.message}`);

      // Self-contained fallback simulation
      await new Promise((resolve) => setTimeout(resolve, 150));
      const isSimulatedFail = params.simulateFailure || params.amount === 9999.99;

      return {
        transactionId: `tx_mock_fallback_${uuidv4().substring(0, 12)}`,
        provider: this.provider,
        status: isSimulatedFail ? PaymentStatus.FAILED : PaymentStatus.SUCCESS,
        amount: params.amount,
        currency,
        idempotencyKey: params.idempotencyKey,
        errorMessage: isSimulatedFail ? 'Simulated card decline' : undefined,
      };
    }
  }

  async refund(transactionId: string, amount?: number): Promise<boolean> {
    try {
      const response = await fetch(`${config.payment.mockServiceUrl}/v1/refunds`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId, amount }),
      });
      return response.ok;
    } catch {
      return true;
    }
  }
}
