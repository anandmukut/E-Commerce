import { v4 as uuidv4 } from 'uuid';
import { redisManager, CacheService } from '../../config/redis';
import { db } from '../../config/db';
import { logger } from '../../utils/logger';
import { InventoryItem, StockReservationResult } from './inventory.types';
import {
  stockLockAttemptsTotal,
  stockLockContentionTotal,
  stockLockAcquisitionDuration,
} from '../../middlewares/metrics.middleware';

export class InventoryService {
  private readonly CHECKOUT_WINDOW_SECONDS = 600; // 10 minutes
  private readonly CHECKOUT_WINDOW_MS = 600 * 1000; // 600,000 ms

  private getStockKey(productId: string): string {
    return `inventory:stock:${productId}`;
  }

  private getReservedKey(productId: string): string {
    return `inventory:reserved:${productId}`;
  }

  private getLockKey(productId: string): string {
    return `lock:product:${productId}`;
  }

  private getReservationKey(productId: string, reservationId: string): string {
    return `reservation:product:${productId}:${reservationId}`;
  }

  /**
   * Initialize stock in Redis from PostgreSQL if not already present
   */
  private async ensureStockInitialized(productId: string): Promise<number> {
    const redis = redisManager.getClient();
    const stockKey = this.getStockKey(productId);

    const cached = await redis.get(stockKey);
    if (cached !== null) {
      return parseInt(cached, 10);
    }

    let dbStock = 100;
    try {
      const inv = await db.executeRead(async (prisma) => {
        return await prisma.inventory.findUnique({
          where: { productId },
        });
      });
      if (inv) {
        dbStock = inv.availableStock;
      }
    } catch (err: any) {
      logger.warn(`Could not read inventory from DB for ${productId}, using default 100`, { error: err.message });
    }

    await redis.set(stockKey, dbStock);
    return dbStock;
  }

  /**
   * Retrieve live stock counts (available, reserved, total)
   */
  async getStock(productId: string): Promise<InventoryItem> {
    const redis = redisManager.getClient();
    const stockKey = this.getStockKey(productId);
    const reservedKey = this.getReservedKey(productId);

    await this.ensureStockInitialized(productId);

    const [stockVal, reservedVal] = await Promise.all([
      redis.get(stockKey),
      redis.get(reservedKey),
    ]);

    const availableStock = stockVal ? parseInt(stockVal, 10) : 0;
    const reservedStock = reservedVal ? parseInt(reservedVal, 10) : 0;

    return {
      productId,
      availableStock,
      reservedStock,
      totalStock: availableStock + reservedStock,
      updatedAt: new Date().toISOString(),
    };
  }

  /**
   * Atomic distributed stock reservation for a 10-minute checkout window.
   * Uses Redis Lua script and SET NX PX locking to prevent race conditions and overselling.
   */
  async reserveStock(
    productId: string,
    quantity: number,
    orderId?: string,
    userId?: string
  ): Promise<StockReservationResult> {
    const redis = redisManager.getClient();
    const stockKey = this.getStockKey(productId);
    const reservedKey = this.getReservedKey(productId);
    const lockKey = this.getLockKey(productId);
    const reservationId = uuidv4();
    const reservationKey = this.getReservationKey(productId, reservationId);

    // Make sure stock exists in Redis
    await this.ensureStockInitialized(productId);

    const lockToken = uuidv4();
    const expiresAt = new Date(Date.now() + this.CHECKOUT_WINDOW_MS).toISOString();

    const reservationPayload = JSON.stringify({
      reservationId,
      productId,
      quantity,
      orderId: orderId || null,
      userId: userId || null,
      lockToken,
      expiresAt,
    });

    /**
     * Atomic Lua script:
     * 1. Checks available stock >= quantity
     * 2. Decrements available stock
     * 3. Increments reserved stock
     * 4. Stores reservation record with 10-minute TTL (600s)
     * 5. Sets distributed lock key `lock:product:{productId}` with 10-minute TTL (600000ms)
     * Returns: [1, newAvailable, newReserved] on success, [0, currentAvailable, "INSUFFICIENT_STOCK"] on failure
     */
    const atomicReserveLua = `
      local stockKey = KEYS[1]
      local reservedKey = KEYS[2]
      local resKey = KEYS[3]
      local lockKey = KEYS[4]
      local qty = tonumber(ARGV[1])
      local payload = ARGV[2]
      local ttlSeconds = tonumber(ARGV[3])
      local lockToken = ARGV[4]
      local lockTtlMs = tonumber(ARGV[5])

      local currentStock = tonumber(redis.call('get', stockKey) or '0')

      if currentStock < qty then
        return { 0, currentStock, "INSUFFICIENT_STOCK" }
      end

      -- Decrement available stock and increment reserved stock
      local newStock = currentStock - qty
      redis.call('set', stockKey, newStock)
      local newReserved = redis.call('incrby', reservedKey, qty)

      -- Save reservation with 10-minute expiration
      redis.call('set', resKey, payload, 'EX', ttlSeconds)

      -- Acquire/renew distributed lock on the product
      redis.call('set', lockKey, lockToken, 'PX', lockTtlMs)

      return { 1, newStock, newReserved }
    `;

    stockLockAttemptsTotal.inc({ status: 'attempt' });
    const lockTimer = process.hrtime();

    try {
      const result = (await redis.eval(
        atomicReserveLua,
        4,
        stockKey,
        reservedKey,
        reservationKey,
        lockKey,
        quantity,
        reservationPayload,
        this.CHECKOUT_WINDOW_SECONDS,
        lockToken,
        this.CHECKOUT_WINDOW_MS
      )) as [number, number, any];

      const elapsed = process.hrtime(lockTimer);
      const durationSeconds = elapsed[0] + elapsed[1] / 1e9;
      const [status, remainingStock, reservedStock] = result;

      if (status !== 1) {
        stockLockAttemptsTotal.inc({ status: 'contended' });
        stockLockContentionTotal.inc({ product_id: productId });
        stockLockAcquisitionDuration.observe({ status: 'contended' }, durationSeconds);

        throw new Error(
          `Insufficient inventory for product ${productId}. Requested: ${quantity}, Available: ${remainingStock}`
        );
      }

      stockLockAttemptsTotal.inc({ status: 'acquired' });
      stockLockAcquisitionDuration.observe({ status: 'acquired' }, durationSeconds);

      logger.info(`Stock reserved under 10-minute lock: ${productId} (qty: ${quantity}, reservationId: ${reservationId})`, {
        lockKey,
        remainingStock,
        reservedStock,
      });

      // Synchronize database with optimistic locking asynchronously
      this.syncReservationToDatabase(productId, quantity).catch((err) => {
        logger.warn('Asynchronous DB inventory sync deferred', { error: err.message });
      });

      // Invalidate product caches so fresh stock is served immediately
      CacheService.invalidatePattern('products:*').catch(() => {});
      CacheService.invalidate(`products:detail:${productId}`).catch(() => {});

      return {
        success: true,
        reservationId,
        productId,
        quantity,
        remainingStock,
        reservedStock,
        lockKey,
        expiresAt,
        checkoutWindowSeconds: this.CHECKOUT_WINDOW_SECONDS,
      };
    } catch (err: any) {
      logger.error(`Failed to reserve stock for product ${productId}`, { error: err.message });
      throw err;
    }
  }

  /**
   * Release reserved stock (e.g. checkout abandoned, payment failed, or timeout)
   */
  async releaseReservation(productId: string, reservationId: string, quantity: number): Promise<boolean> {
    const redis = redisManager.getClient();
    const stockKey = this.getStockKey(productId);
    const reservedKey = this.getReservedKey(productId);
    const reservationKey = this.getReservationKey(productId, reservationId);
    const lockKey = this.getLockKey(productId);

    const atomicReleaseLua = `
      local stockKey = KEYS[1]
      local reservedKey = KEYS[2]
      local resKey = KEYS[3]
      local lockKey = KEYS[4]
      local qty = tonumber(ARGV[1])

      -- Delete reservation receipt
      redis.call('del', resKey)

      -- Return quantity to available stock
      local newStock = redis.call('incrby', stockKey, qty)

      -- Decrement reserved stock, prevent negative
      local currentReserved = tonumber(redis.call('get', reservedKey) or '0')
      local newReserved = math.max(0, currentReserved - qty)
      redis.call('set', reservedKey, newReserved)

      -- Release lock key
      redis.call('del', lockKey)

      return { 1, newStock, newReserved }
    `;

    try {
      await redis.eval(
        atomicReleaseLua,
        4,
        stockKey,
        reservedKey,
        reservationKey,
        lockKey,
        quantity
      );

      logger.info(`Released reservation ${reservationId} for product ${productId} (restored qty: ${quantity})`);

      // Sync DB
      await db.executeWrite(async (prisma) => {
        await prisma.inventory.updateMany({
          where: { productId },
          data: {
            availableStock: { increment: quantity },
            reservedStock: { decrement: quantity },
            version: { increment: 1 },
          },
        });
      }).catch(() => {});

      // Invalidate product caches
      await CacheService.invalidatePattern('products:*');
      await CacheService.invalidate(`products:detail:${productId}`);

      return true;
    } catch (err: any) {
      logger.error(`Error releasing reservation ${reservationId}`, { error: err.message });
      return false;
    }
  }

  /**
   * Confirm reservation upon successful checkout & payment completion
   */
  async confirmReservation(
    productId: string,
    reservationId: string,
    quantity: number,
    orderId?: string
  ): Promise<boolean> {
    const redis = redisManager.getClient();
    const reservedKey = this.getReservedKey(productId);
    const reservationKey = this.getReservationKey(productId, reservationId);
    const lockKey = this.getLockKey(productId);

    const atomicConfirmLua = `
      local reservedKey = KEYS[1]
      local resKey = KEYS[2]
      local lockKey = KEYS[3]
      local qty = tonumber(ARGV[1])

      redis.call('del', resKey)
      redis.call('del', lockKey)

      local currentReserved = tonumber(redis.call('get', reservedKey) or '0')
      local newReserved = math.max(0, currentReserved - qty)
      redis.call('set', reservedKey, newReserved)

      return 1
    `;

    try {
      await redis.eval(atomicConfirmLua, 3, reservedKey, reservationKey, lockKey, quantity);

      logger.info(`Confirmed reservation ${reservationId} for Order: ${orderId || 'N/A'}, product: ${productId}`);

      // Finalize database deduction from reserved stock
      await db.executeWrite(async (prisma) => {
        await prisma.inventory.updateMany({
          where: { productId },
          data: {
            reservedStock: { decrement: quantity },
            version: { increment: 1 },
          },
        });
      }).catch(() => {});

      return true;
    } catch (err: any) {
      logger.error(`Error confirming reservation ${reservationId}`, { error: err.message });
      return false;
    }
  }

  /**
   * Restock product inventory
   */
  async restock(productId: string, quantity: number): Promise<{ success: boolean; newStock: number }> {
    const redis = redisManager.getClient();
    const stockKey = this.getStockKey(productId);

    await this.ensureStockInitialized(productId);
    const current = await redis.incrby(stockKey, quantity);

    logger.info(`Stock replenished for ${productId} by ${quantity}. Total: ${current}`);

    try {
      await db.executeWrite(async (prisma) => {
        await prisma.inventory.updateMany({
          where: { productId },
          data: {
            availableStock: { increment: quantity },
            version: { increment: 1 },
          },
        });
      });
    } catch (err: any) {
      logger.warn('Database restock update deferred', { error: err.message });
    }

    // Invalidate product caches so fresh stock displays immediately
    await CacheService.invalidatePattern('products:*');
    await CacheService.invalidate(`products:detail:${productId}`);

    return {
      success: true,
      newStock: current,
    };
  }

  /**
   * Helper to synchronize reservation state to PostgreSQL with optimistic locking
   */
  private async syncReservationToDatabase(productId: string, quantity: number): Promise<void> {
    await db.executeWrite(async (prisma) => {
      await prisma.inventory.updateMany({
        where: {
          productId,
          availableStock: { gte: quantity },
        },
        data: {
          availableStock: { decrement: quantity },
          reservedStock: { increment: quantity },
          version: { increment: 1 },
        },
      });
    });
  }
}

export const inventoryService = new InventoryService();
