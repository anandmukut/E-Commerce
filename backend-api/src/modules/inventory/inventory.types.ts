import { z } from 'zod';

export const ReserveStockSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'Product ID is required'),
    quantity: z.number().int().positive('Quantity must be greater than 0'),
    orderId: z.string().optional(),
    userId: z.string().optional(),
  }),
});

export const ReleaseReservationSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'Product ID is required'),
    reservationId: z.string().min(1, 'Reservation ID is required'),
    quantity: z.number().int().positive('Quantity must be greater than 0'),
  }),
});

export const ConfirmReservationSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'Product ID is required'),
    reservationId: z.string().min(1, 'Reservation ID is required'),
    quantity: z.number().int().positive('Quantity must be greater than 0'),
    orderId: z.string().optional(),
  }),
});

export const RestockSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'Product ID is required'),
    quantity: z.number().int().positive('Quantity must be greater than 0'),
  }),
});

export interface InventoryItem {
  productId: string;
  availableStock: number;
  reservedStock: number;
  totalStock: number;
  version?: number;
  updatedAt: string;
}

export interface StockReservationResult {
  success: boolean;
  reservationId: string;
  productId: string;
  quantity: number;
  remainingStock: number;
  reservedStock: number;
  lockKey: string;
  expiresAt: string;
  checkoutWindowSeconds: number;
}
