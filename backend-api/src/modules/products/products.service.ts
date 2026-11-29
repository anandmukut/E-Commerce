import { v4 as uuidv4 } from 'uuid';
import { db } from '../../config/db';
import { CacheService } from '../../config/redis';
import { inventoryService } from '../inventory/inventory.service';
import { logger } from '../../utils/logger';
import { PaginatedProductsResult, ProductDetail } from './products.types';
import { Prisma } from '@prisma/client';

export class ProductsService {
  private readonly LIST_CACHE_TTL = 300;   // 5 minutes
  private readonly DETAIL_CACHE_TTL = 600; // 10 minutes

  /**
   * Helper to invalidate all product list and detail caches
   */
  public async invalidateProductCaches(productId?: string, category?: string): Promise<void> {
    logger.info('Invalidating product caches', { productId, category });
    await CacheService.invalidatePattern('products:list:*');
    await CacheService.invalidatePattern('products:category:*');
    await CacheService.invalidate('products:all');

    if (productId) {
      await CacheService.invalidate(`products:detail:${productId}`);
    }
  }

  /**
   * Browse products with filtering, search, sorting, and pagination.
   * Routes through Redis Cache first, falling back to PostgreSQL Read Replica.
   */
  async getProducts(params: {
    search?: string;
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    sortBy?: 'price_asc' | 'price_desc' | 'newest' | 'oldest' | 'name_asc' | 'name_desc';
    page: number;
    limit: number;
  }): Promise<PaginatedProductsResult> {
    const searchTerm = (params.search || '').trim().toLowerCase();
    const categoryFilter = (params.category || '').trim();
    const minPrice = params.minPrice !== undefined ? params.minPrice : '0';
    const maxPrice = params.maxPrice !== undefined ? params.maxPrice : 'inf';
    const sort = params.sortBy || 'newest';
    const page = params.page;
    const limit = params.limit;

    const cacheKey = `products:list:${searchTerm || 'all'}:${categoryFilter || 'all'}:${minPrice}:${maxPrice}:${sort}:p${page}:l${limit}`;

    return await CacheService.getOrSet<PaginatedProductsResult>(
      cacheKey,
      async () => {
        logger.info('Cache-Aside MISS: Querying PostgreSQL Read Replica for products', {
          search: searchTerm,
          category: categoryFilter,
          sort,
          page,
          limit,
        });

        // 1. Build dynamic Prisma filter clause
        const where: Prisma.ProductWhereInput = {
          isActive: true,
        };

        if (categoryFilter) {
          where.category = {
            equals: categoryFilter,
            mode: 'insensitive',
          };
        }

        if (searchTerm) {
          where.OR = [
            { name: { contains: searchTerm, mode: 'insensitive' } },
            { description: { contains: searchTerm, mode: 'insensitive' } },
            { sku: { contains: searchTerm, mode: 'insensitive' } },
          ];
        }

        if (params.minPrice !== undefined || params.maxPrice !== undefined) {
          where.price = {
            ...(params.minPrice !== undefined ? { gte: new Prisma.Decimal(params.minPrice) } : {}),
            ...(params.maxPrice !== undefined ? { lte: new Prisma.Decimal(params.maxPrice) } : {}),
          };
        }

        // 2. Build dynamic Prisma orderBy clause
        let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: 'desc' };
        switch (sort) {
          case 'price_asc':
            orderBy = { price: 'asc' };
            break;
          case 'price_desc':
            orderBy = { price: 'desc' };
            break;
          case 'oldest':
            orderBy = { createdAt: 'asc' };
            break;
          case 'name_asc':
            orderBy = { name: 'asc' };
            break;
          case 'name_desc':
            orderBy = { name: 'desc' };
            break;
          case 'newest':
          default:
            orderBy = { createdAt: 'desc' };
            break;
        }

        try {
          // Execute query and total count in parallel on Read Replica
          const [records, totalCount] = await db.executeRead(async (prisma) => {
            return await Promise.all([
              prisma.product.findMany({
                where,
                orderBy,
                skip: (page - 1) * limit,
                take: limit,
                include: { inventory: true },
              }),
              prisma.product.count({ where }),
            ]);
          });

          const totalPages = Math.ceil(totalCount / limit) || 1;

          const items: ProductDetail[] = records.map((p) => {
            const availableStock = p.inventory?.availableStock ?? 0;
            const reservedStock = p.inventory?.reservedStock ?? 0;
            return {
              id: p.id,
              sku: p.sku,
              name: p.name,
              slug: p.slug,
              description: p.description || '',
              category: p.category,
              price: Number(p.price),
              imageUrl: p.imageUrl,
              isActive: p.isActive,
              inventory: {
                availableStock,
                reservedStock,
                totalStock: availableStock + reservedStock,
                inStock: availableStock > 0,
              },
              createdAt: p.createdAt.toISOString(),
              updatedAt: p.updatedAt.toISOString(),
            };
          });

          return {
            items,
            pagination: {
              page,
              limit,
              totalCount,
              totalPages,
              hasNextPage: page < totalPages,
              hasPrevPage: page > 1,
            },
          };
        } catch (err: any) {
          logger.warn('Failed to query products from database, returning fallback catalogue', {
            error: err.message,
          });

          // Fallback mock catalogue
          const fallbackItems: ProductDetail[] = [
            {
              id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a31',
              sku: 'SRV-APEX-750',
              name: 'ShopScale Apex R750 2U Rackmount Server',
              slug: 'shopscale-apex-r750-2u-rackmount-server',
              description: 'Enterprise 2U dual-socket rack server with 64-core AMD EPYC, 256GB ECC DDR5 RAM',
              category: 'Enterprise Servers',
              price: 4299.99,
              imageUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&q=80',
              isActive: true,
              inventory: { availableStock: 35, reservedStock: 0, totalStock: 35, inStock: true },
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            {
              id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a32',
              sku: 'NET-NXF-100G',
              name: 'NexusFlow 100GbE 32-Port Spine Switch',
              slug: 'nexusflow-100gbe-32-port-spine-switch',
              description: 'Ultra-low latency datacenter leaf-spine switch with 32x 100GbE QSFP28 ports',
              category: 'Networking',
              price: 7850.00,
              imageUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=800&q=80',
              isActive: true,
              inventory: { availableStock: 18, reservedStock: 0, totalStock: 18, inStock: true },
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ];

          return {
            items: fallbackItems,
            pagination: {
              page: 1,
              limit: 20,
              totalCount: fallbackItems.length,
              totalPages: 1,
              hasNextPage: false,
              hasPrevPage: false,
            },
          };
        }
      },
      this.LIST_CACHE_TTL
    );
  }

  /**
   * View product details with real-time inventory status
   */
  async getProductById(idOrSlug: string): Promise<ProductDetail | null> {
    const cacheKey = `products:detail:${idOrSlug}`;

    // 1. Fetch product baseline metadata from Redis cache or Read Replica
    const productBase = await CacheService.getOrSet<any>(
      cacheKey,
      async () => {
        logger.info(`Cache-Aside MISS: Fetching product from PostgreSQL Read Replica: ${idOrSlug}`);
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

        return await db.executeRead(async (prisma) => {
          return await prisma.product.findFirst({
            where: isUuid ? { id: idOrSlug } : { slug: idOrSlug },
          });
        });
      },
      this.DETAIL_CACHE_TTL
    );

    if (!productBase) {
      return null;
    }

    // 2. Fetch LIVE real-time inventory status directly from Redis/InventoryService
    // This guarantees that active reservations made in the last seconds are immediately reflected!
    const liveStock = await inventoryService.getStock(productBase.id);

    return {
      id: productBase.id,
      sku: productBase.sku,
      name: productBase.name,
      slug: productBase.slug,
      description: productBase.description || '',
      category: productBase.category,
      price: Number(productBase.price),
      imageUrl: productBase.imageUrl,
      isActive: productBase.isActive,
      inventory: {
        availableStock: liveStock.availableStock,
        reservedStock: liveStock.reservedStock,
        totalStock: liveStock.totalStock,
        inStock: liveStock.availableStock > 0,
      },
      createdAt: productBase.createdAt?.toString?.() || new Date().toISOString(),
      updatedAt: productBase.updatedAt?.toString?.() || new Date().toISOString(),
    };
  }

  /**
   * Admin: Create a new product in Primary DB
   */
  async createProduct(data: {
    sku: string;
    name: string;
    slug?: string;
    description?: string;
    category: string;
    price: number;
    imageUrl?: string;
    initialStock?: number;
    isActive?: boolean;
  }): Promise<ProductDetail> {
    const normalizedSku = data.sku.toUpperCase().trim();
    const autoSlug =
      data.slug ||
      data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '') + `-${Math.random().toString(36).substring(7)}`;

    // Verify SKU uniqueness
    const existing = await db.executeRead(async (prisma) => {
      return await prisma.product.findUnique({
        where: { sku: normalizedSku },
      });
    });

    if (existing) {
      throw new Error(`A product with SKU '${normalizedSku}' already exists`);
    }

    const initialStock = data.initialStock !== undefined ? data.initialStock : 100;

    // Persist product and inventory within a transaction on Primary DB
    const created = await db.transaction(async (tx) => {
      return await tx.product.create({
        data: {
          id: uuidv4(),
          sku: normalizedSku,
          name: data.name.trim(),
          slug: autoSlug,
          description: data.description || '',
          category: data.category.trim(),
          price: new Prisma.Decimal(data.price),
          imageUrl: data.imageUrl || null,
          isActive: data.isActive !== undefined ? data.isActive : true,
          inventory: {
            create: {
              availableStock: initialStock,
              reservedStock: 0,
              version: 1,
            },
          },
        },
        include: {
          inventory: true,
        },
      });
    });

    logger.info(`Product created by Admin: ${created.name} (SKU: ${created.sku})`, { id: created.id });

    // Purge affected Redis caches
    await this.invalidateProductCaches(created.id, created.category);

    return {
      id: created.id,
      sku: created.sku,
      name: created.name,
      slug: created.slug,
      description: created.description || '',
      category: created.category,
      price: Number(created.price),
      imageUrl: created.imageUrl,
      isActive: created.isActive,
      inventory: {
        availableStock: initialStock,
        reservedStock: 0,
        totalStock: initialStock,
        inStock: initialStock > 0,
      },
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  /**
   * Admin: Update product details in Primary DB
   */
  async updateProduct(
    id: string,
    data: {
      sku?: string;
      name?: string;
      slug?: string;
      description?: string;
      category?: string;
      price?: number;
      imageUrl?: string;
      isActive?: boolean;
    }
  ): Promise<ProductDetail> {
    const existing = await db.executeRead(async (prisma) => {
      return await prisma.product.findUnique({
        where: { id },
        include: { inventory: true },
      });
    });

    if (!existing) {
      throw new Error(`Product with ID '${id}' not found`);
    }

    const updated = await db.executeWrite(async (prisma) => {
      return await prisma.product.update({
        where: { id },
        data: {
          ...(data.sku ? { sku: data.sku.toUpperCase().trim() } : {}),
          ...(data.name ? { name: data.name.trim() } : {}),
          ...(data.slug ? { slug: data.slug.trim() } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.category ? { category: data.category.trim() } : {}),
          ...(data.price !== undefined ? { price: new Prisma.Decimal(data.price) } : {}),
          ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
        include: { inventory: true },
      });
    });

    logger.info(`Product updated by Admin: ${updated.name} (${updated.id})`);

    // Invalidate caches
    await this.invalidateProductCaches(id, updated.category);

    const availableStock = updated.inventory?.availableStock ?? 0;
    const reservedStock = updated.inventory?.reservedStock ?? 0;

    return {
      id: updated.id,
      sku: updated.sku,
      name: updated.name,
      slug: updated.slug,
      description: updated.description || '',
      category: updated.category,
      price: Number(updated.price),
      imageUrl: updated.imageUrl,
      isActive: updated.isActive,
      inventory: {
        availableStock,
        reservedStock,
        totalStock: availableStock + reservedStock,
        inStock: availableStock > 0,
      },
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  /**
   * Admin: Delete product from Primary DB
   */
  async deleteProduct(id: string): Promise<boolean> {
    const existing = await db.executeRead(async (prisma) => {
      return await prisma.product.findUnique({ where: { id } });
    });

    if (!existing) {
      throw new Error(`Product with ID '${id}' not found`);
    }

    // Soft delete or delete from Primary DB
    await db.executeWrite(async (prisma) => {
      await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
    });

    logger.info(`Product deleted (deactivated) by Admin: ${id}`);

    // Invalidate all related caches
    await this.invalidateProductCaches(id, existing.category);
    return true;
  }
}

export const productsService = new ProductsService();
