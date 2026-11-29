import { redisManager } from '../../config/redis';
import { db } from '../../config/db';
import { logger } from '../../utils/logger';
import { CartItem, ValidatedCart, ValidatedCartItem } from './cart.types';

export class CartService {
  private readonly CART_TTL_SECONDS = 86400; // Exactly 24 hours

  private getCartKey(userId: string): string {
    return `cart:${userId}`;
  }

  /**
   * Retrieve active shopping cart from Redis Hash with LIVE price and stock validation
   */
  async getCart(userId: string): Promise<ValidatedCart> {
    const key = this.getCartKey(userId);
    const rawItems = await redisManager.hgetall<CartItem>(key);
    const productIds = Object.keys(rawItems);

    if (productIds.length === 0) {
      return {
        userId,
        items: [],
        totalAmount: 0,
        itemCount: 0,
        hasStockIssues: false,
        hasPriceChanges: false,
        expiresInSeconds: 0,
        updatedAt: new Date().toISOString(),
      };
    }

    // Live validation against PostgreSQL / Read Replica
    let liveProducts: Record<string, { price: number; name: string; isActive: boolean; availableStock: number }> = {};

    try {
      const records = await db.executeRead(async (prisma) => {
        return await prisma.product.findMany({
          where: { id: { in: productIds } },
          include: { inventory: true },
        });
      });

      for (const p of records) {
        liveProducts[p.id] = {
          price: Number(p.price),
          name: p.name,
          isActive: p.isActive,
          availableStock: p.inventory?.availableStock ?? 0,
        };
      }
    } catch (err: any) {
      logger.warn('Could not batch fetch live products for cart validation, falling back to cached values', {
        error: err.message,
      });
    }

    const validatedItems: ValidatedCartItem[] = [];
    let totalAmount = 0;
    let itemCount = 0;
    let hasStockIssues = false;
    let hasPriceChanges = false;

    for (const [productId, rawItem] of Object.entries(rawItems)) {
      const live = liveProducts[productId];
      const currentPrice = live ? live.price : rawItem.price;
      const availableStock = live ? live.availableStock : 100;
      const inStock = live ? live.isActive && availableStock >= rawItem.quantity : true;
      const priceChanged = live ? Math.abs(live.price - rawItem.price) > 0.001 : false;
      const priceDifference = live ? Math.round((live.price - rawItem.price) * 100) / 100 : 0;

      if (!inStock) hasStockIssues = true;
      if (priceChanged) hasPriceChanges = true;

      const subtotal = Math.round(currentPrice * rawItem.quantity * 100) / 100;
      if (inStock) {
        totalAmount += subtotal;
      }
      itemCount += rawItem.quantity;

      validatedItems.push({
        ...rawItem,
        price: rawItem.price,
        currentPrice,
        priceChanged,
        priceDifference,
        availableStock,
        inStock,
        subtotal,
      });
    }

    // Refresh 24-hour expiration on user cart
    await redisManager.expire(key, this.CART_TTL_SECONDS);
    const ttlRemaining = await redisManager.ttl(key);

    return {
      userId,
      items: validatedItems,
      totalAmount: Math.round(totalAmount * 100) / 100,
      itemCount,
      hasStockIssues,
      hasPriceChanges,
      expiresInSeconds: ttlRemaining > 0 ? ttlRemaining : this.CART_TTL_SECONDS,
      updatedAt: new Date().toISOString(),
    };
  }

  /**
   * Add item to Redis Hash cart, check live product existence and stock
   */
  async addItem(userId: string, productId: string, quantity: number): Promise<ValidatedCart> {
    const key = this.getCartKey(userId);

    // 1. Fetch live product info and stock
    let productRecord: any = null;
    try {
      productRecord = await db.executeRead(async (prisma) => {
        return await prisma.product.findUnique({
          where: { id: productId },
          include: { inventory: true },
        });
      });
    } catch (err: any) {
      logger.warn(`Could not verify product ${productId} before adding to cart`, { error: err.message });
    }

    if (!productRecord && process.env.NODE_ENV === 'production') {
      throw new Error(`Product ${productId} does not exist or is inactive`);
    }

    const price = productRecord ? Number(productRecord.price) : 100.0;
    const name = productRecord ? productRecord.name : 'ShopScale Product';
    const sku = productRecord ? productRecord.sku : undefined;
    const imageUrl = productRecord ? productRecord.imageUrl : undefined;
    const availableStock = productRecord?.inventory?.availableStock ?? 100;

    // 2. Check existing item in Redis Hash
    const existing = await redisManager.hget<CartItem>(key, productId);
    const newQuantity = existing ? existing.quantity + quantity : quantity;

    if (newQuantity > availableStock) {
      throw new Error(
        `Requested quantity (${newQuantity}) exceeds available stock (${availableStock}) for ${name}`
      );
    }

    const item: CartItem = {
      productId,
      name,
      price,
      quantity: newQuantity,
      sku,
      imageUrl,
      addedAt: existing ? existing.addedAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // 3. Write to Redis Hash and renew 24-hour TTL
    await redisManager.hset(key, productId, item);
    await redisManager.expire(key, this.CART_TTL_SECONDS);

    logger.info(`Added item to cart: ${productId} (qty: ${newQuantity}) for user: ${userId}`);
    return this.getCart(userId);
  }

  /**
   * Update quantity of an item in the Redis Hash cart
   */
  async updateQuantity(userId: string, productId: string, quantity: number): Promise<ValidatedCart> {
    const key = this.getCartKey(userId);

    if (quantity <= 0) {
      return this.removeItem(userId, productId);
    }

    const existing = await redisManager.hget<CartItem>(key, productId);
    if (!existing) {
      throw new Error(`Product ${productId} is not in the shopping cart`);
    }

    // Verify stock availability
    let availableStock = 100;
    try {
      const inv = await db.executeRead(async (prisma) => {
        return await prisma.inventory.findUnique({
          where: { productId },
        });
      });
      if (inv) availableStock = inv.availableStock;
    } catch {
      // fallback
    }

    if (quantity > availableStock) {
      throw new Error(
        `Requested quantity (${quantity}) exceeds available stock (${availableStock})`
      );
    }

    existing.quantity = quantity;
    existing.updatedAt = new Date().toISOString();

    await redisManager.hset(key, productId, existing);
    await redisManager.expire(key, this.CART_TTL_SECONDS);

    logger.info(`Updated item quantity in cart: ${productId} (qty: ${quantity}) for user: ${userId}`);
    return this.getCart(userId);
  }

  /**
   * Remove item from Redis Hash cart
   */
  async removeItem(userId: string, productId: string): Promise<ValidatedCart> {
    const key = this.getCartKey(userId);
    await redisManager.hdel(key, productId);

    const remainingCount = await redisManager.hlen(key);
    if (remainingCount > 0) {
      await redisManager.expire(key, this.CART_TTL_SECONDS);
    } else {
      await redisManager.del(key);
    }

    logger.info(`Removed item from cart: ${productId} for user: ${userId}`);
    return this.getCart(userId);
  }

  /**
   * Clear active cart
   */
  async clearCart(userId: string): Promise<void> {
    const key = this.getCartKey(userId);
    await redisManager.del(key);
    logger.info(`Cleared shopping cart for user: ${userId}`);
  }
}

export const cartService = new CartService();
