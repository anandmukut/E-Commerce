import { z } from 'zod';
import { OrderStatus, PaymentProvider } from '@prisma/client';

export const CheckoutSchema = z.object({
  body: z.object({
    shippingAddress: z
      .union([
        z.string().min(5, 'Shipping address is required'),
        z.object({
          recipient: z.string().optional(),
          street: z.string().min(2, 'Street is required'),
          city: z.string().min(2, 'City is required'),
          state: z.string().min(2, 'State is required'),
          postalCode: z.string().min(2, 'Postal code is required'),
          country: z.string().min(2, 'Country is required'),
        }),
      ]),
    paymentProvider: z
      .enum(['MOCK_GATEWAY', 'STRIPE', 'RAZORPAY', 'mock_gateway', 'stripe', 'razorpay'])
      .optional()
      .default('MOCK_GATEWAY')
      .transform((val) => val.toUpperCase() as PaymentProvider),
    idempotencyKey: z.string().optional(),
    simulateFailure: z.boolean().optional().default(false),
  }),
});

export const QueryOrdersSchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .default('1')
      .transform((val) => Math.max(1, parseInt(val, 10) || 1)),
    limit: z
      .string()
      .optional()
      .default('10')
      .transform((val) => Math.min(50, Math.max(1, parseInt(val, 10) || 10))),
  }),
});

export interface OrderItemDetail {
  id: string;
  productId: string;
  name: string;
  quantity: number;
  priceAtPurchase: number;
  subtotal: number;
}

export interface OrderDetail {
  id: string;
  userId: string;
  totalAmount: number;
  status: OrderStatus;
  shippingAddress: any;
  items: OrderItemDetail[];
  payment?: {
    id: string;
    transactionId: string;
    provider: PaymentProvider;
    amount: number;
    status: string;
    receiptUrl?: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CheckoutResult {
  order: OrderDetail;
  payment: {
    transactionId: string;
    provider: PaymentProvider;
    status: string;
    amount: number;
    currency: string;
    receiptUrl?: string;
  };
  checkoutFlowSteps: string[];
}
