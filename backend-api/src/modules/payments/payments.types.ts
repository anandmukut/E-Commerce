import { z } from 'zod';
import { PaymentProvider, PaymentStatus } from '@prisma/client';

export const ProcessPaymentSchema = z.object({
  body: z.object({
    orderId: z.string().min(1, 'Order ID is required'),
    amount: z.number().positive('Amount must be positive'),
    currency: z.string().optional().default('INR'),
    idempotencyKey: z.string().optional(),
    provider: z
      .enum(['MOCK_GATEWAY', 'STRIPE', 'RAZORPAY', 'mock_gateway', 'stripe', 'razorpay'])
      .optional()
      .default('MOCK_GATEWAY')
      .transform((val) => val.toUpperCase() as PaymentProvider),
    simulateFailure: z.boolean().optional().default(false),
  }),
});

export const PaymentWebhookSchema = z.object({
  body: z.object({
    eventId: z.string(),
    eventType: z.string(),
    chargeId: z.string(),
    orderId: z.string(),
    amount: z.number(),
    status: z.enum(['succeeded', 'failed', 'refunded']),
  }),
});

export interface PaymentDetails {
  id: string;
  orderId: string;
  transactionId: string;
  provider: PaymentProvider;
  amount: number;
  status: PaymentStatus;
  idempotencyKey: string;
  receiptUrl?: string;
  createdAt: string;
}
