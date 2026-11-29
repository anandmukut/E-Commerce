import { z } from 'zod';

export const QueryProductsSchema = z.object({
  query: z.object({
    search: z.string().optional(),
    q: z.string().optional(),
    category: z.string().optional(),
    minPrice: z
      .string()
      .optional()
      .transform((val) => (val ? parseFloat(val) : undefined)),
    maxPrice: z
      .string()
      .optional()
      .transform((val) => (val ? parseFloat(val) : undefined)),
    sortBy: z
      .enum(['price_asc', 'price_desc', 'newest', 'oldest', 'name_asc', 'name_desc'])
      .optional()
      .default('newest'),
    page: z
      .string()
      .optional()
      .default('1')
      .transform((val) => Math.max(1, parseInt(val, 10) || 1)),
    limit: z
      .string()
      .optional()
      .default('20')
      .transform((val) => Math.min(100, Math.max(1, parseInt(val, 10) || 20))),
  }),
});

export const CreateProductSchema = z.object({
  body: z.object({
    sku: z.string().min(3, 'SKU must be at least 3 characters long').toUpperCase().trim(),
    name: z.string().min(2, 'Product name is required').trim(),
    slug: z.string().optional(),
    description: z.string().optional(),
    category: z.string().min(2, 'Category is required').trim(),
    price: z.number().positive('Price must be greater than 0'),
    imageUrl: z.string().url().optional().or(z.literal('')),
    initialStock: z.number().int().nonnegative('Initial stock cannot be negative').default(100),
    isActive: z.boolean().optional().default(true),
  }),
});

export const UpdateProductSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Product ID is required'),
  }),
  body: z.object({
    sku: z.string().min(3).toUpperCase().trim().optional(),
    name: z.string().min(2).trim(),
    slug: z.string().optional(),
    description: z.string().optional(),
    category: z.string().min(2).trim(),
    price: z.number().positive(),
    imageUrl: z.string().url().optional().or(z.literal('')),
    isActive: z.boolean().optional(),
  }),
});

export const PatchProductSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Product ID is required'),
  }),
  body: z.object({
    sku: z.string().min(3).toUpperCase().trim().optional(),
    name: z.string().min(2).trim().optional(),
    slug: z.string().optional(),
    description: z.string().optional(),
    category: z.string().min(2).trim().optional(),
    price: z.number().positive().optional(),
    imageUrl: z.string().url().optional().or(z.literal('')).optional(),
    isActive: z.boolean().optional(),
  }),
});

export interface ProductInventoryStatus {
  availableStock: number;
  reservedStock: number;
  totalStock: number;
  inStock: boolean;
}

export interface ProductDetail {
  id: string;
  sku: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  price: number;
  imageUrl?: string | null;
  isActive: boolean;
  inventory?: ProductInventoryStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedProductsResult {
  items: ProductDetail[];
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}
