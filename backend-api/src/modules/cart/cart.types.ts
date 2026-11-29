import { z } from 'zod';

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  sku?: string;
  addedAt: string;
  updatedAt: string;
}

export interface ValidatedCartItem extends CartItem {
  currentPrice: number;
  priceChanged: boolean;
  priceDifference: number;
  availableStock: number;
  inStock: boolean;
  subtotal: number;
}

export interface ValidatedCart {
  userId: string;
  items: ValidatedCartItem[];
  totalAmount: number;
  itemCount: number;
  hasStockIssues: boolean;
  hasPriceChanges: boolean;
  expiresInSeconds: number;
  updatedAt: string;
}

export const AddCartItemSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'Product ID is required'),
    quantity: z.number().int().positive('Quantity must be greater than 0').default(1),
  }),
});

export const UpdateCartItemQuantitySchema = z.object({
  body: z.object({
    quantity: z.number().int().min(0, 'Quantity must be 0 or greater'),
  }),
  params: z.object({
    productId: z.string().min(1, 'Product ID is required'),
  }),
});

export const RemoveCartItemSchema = z.object({
  params: z.object({
    productId: z.string().min(1, 'Product ID is required'),
  }),
});
