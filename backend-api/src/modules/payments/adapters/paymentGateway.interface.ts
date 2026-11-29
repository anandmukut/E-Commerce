import { PaymentProvider, PaymentStatus } from '@prisma/client';

export interface ProcessPaymentParams {
  orderId: string;
  amount: number;
  currency?: string;
  idempotencyKey: string;
  userEmail?: string;
  simulateFailure?: boolean;
  metadata?: Record<string, any>;
}

export interface PaymentGatewayResult {
  transactionId: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  amount: number;
  currency: string;
  idempotencyKey: string;
  receiptUrl?: string;
  errorMessage?: string;
  rawResponse?: any;
}

export interface IPaymentGateway {
  readonly provider: PaymentProvider;
  processPayment(params: ProcessPaymentParams): Promise<PaymentGatewayResult>;
  refund(transactionId: string, amount?: number): Promise<boolean>;
}
