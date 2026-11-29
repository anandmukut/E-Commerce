import { v4 as uuidv4 } from 'uuid';
import { db } from '../../config/db';
import { rabbitMQManager } from '../../config/rabbitmq';
import { cartService } from '../cart/cart.service';
import { inventoryService } from '../inventory/inventory.service';
import { PaymentGatewayFactory } from '../payments/adapters/paymentGateway.factory';
import { logger } from '../../utils/logger';
import { CheckoutResult, OrderDetail, OrderItemDetail } from './orders.types';
import { OrderStatus, PaymentProvider, PaymentStatus, Prisma, Role } from '@prisma/client';
import { activeConcurrentCheckouts } from '../../middlewares/metrics.middleware';

export class OrdersService {
  /**
   * Complete 7-Step High-Level Design (HLD) Checkout Transaction Flow
   */
  async checkout(
    userId: string,
    userEmail: string,
    params: {
      shippingAddress: any;
      paymentProvider?: PaymentProvider;
      idempotencyKey?: string;
      simulateFailure?: boolean;
    }
  ): Promise<CheckoutResult> {
    activeConcurrentCheckouts.inc();
    try {
      const orderId = uuidv4();
    const provider = params.paymentProvider || PaymentProvider.MOCK_GATEWAY;
    const idempotencyKey = params.idempotencyKey || `idemp_order_${orderId}_${Date.now()}`;
    const flowStepsCompleted: string[] = [];

    logger.info(`Starting 7-Step Checkout Flow for User: ${userId}`, { orderId, provider });

    // =========================================================================
    // STEP 1: Fetch and validate user's active shopping cart from Redis
    // =========================================================================
    const cart = await cartService.getCart(userId);
    if (!cart.items || cart.items.length === 0) {
      throw new Error('Cannot checkout: Shopping cart is empty');
    }

    if (cart.hasStockIssues) {
      const outOfStockItems = cart.items
        .filter((it) => !it.inStock)
        .map((it) => `${it.name} (Requested: ${it.quantity}, Available: ${it.availableStock})`)
        .join(', ');
      throw new Error(`Cannot checkout: Insufficient stock for item(s): ${outOfStockItems}`);
    }

    flowStepsCompleted.push(`1. Fetched and verified Redis cart: ${cart.items.length} items, total: ₹${cart.totalAmount}`);
    logger.info(`[Checkout Step 1] Validated cart for user ${userId} (₹${cart.totalAmount})`);

    // =========================================================================
    // STEP 2: Acquire Redis distributed stock locks for each cart item
    // =========================================================================
    const acquiredReservations: Array<{ productId: string; reservationId: string; quantity: number }> = [];

    try {
      for (const item of cart.items) {
        const reservation = await inventoryService.reserveStock(item.productId, item.quantity, orderId, userId);
        acquiredReservations.push({
          productId: item.productId,
          reservationId: reservation.reservationId,
          quantity: item.quantity,
        });
      }
      flowStepsCompleted.push(`2. Acquired Redis atomic distributed stock locks (10-minute window) for ${acquiredReservations.length} items`);
      logger.info(`[Checkout Step 2] Acquired stock locks for all items: Order ${orderId}`);
    } catch (err: any) {
      // Step 2 rollback: Release any partially acquired reservations
      logger.error(`[Checkout Step 2 Failed] Stock lock acquisition failed: ${err.message}. Rolling back locks...`);
      for (const res of acquiredReservations) {
        await inventoryService.releaseReservation(res.productId, res.reservationId, res.quantity).catch(() => {});
      }
      throw new Error(`Checkout aborted during stock reservation: ${err.message}`);
    }

    // =========================================================================
    // STEP 3: Initiate payment via the Modular Payment Gateway
    // =========================================================================
    flowStepsCompleted.push(`3. Initiating payment via ${provider} with idempotency key: ${idempotencyKey}`);
    const gateway = PaymentGatewayFactory.getGateway(provider);

    const paymentResult = await gateway.processPayment({
      orderId,
      amount: cart.totalAmount,
      currency: 'INR',
      idempotencyKey,
      userEmail,
      simulateFailure: params.simulateFailure,
    });

    // =========================================================================
    // STEP 4: If payment fails -> Automatically rollback all Redis stock locks
    // =========================================================================
    if (paymentResult.status !== PaymentStatus.SUCCESS) {
      logger.warn(`[Checkout Step 4] Payment failed: ${paymentResult.errorMessage || 'Declined'}. Releasing Redis stock locks...`);
      for (const res of acquiredReservations) {
        await inventoryService.releaseReservation(res.productId, res.reservationId, res.quantity).catch(() => {});
      }
      flowStepsCompleted.push(`4. Payment failed. Automatically released all ${acquiredReservations.length} Redis stock locks.`);
      throw new Error(`Payment processing failed: ${paymentResult.errorMessage || 'Transaction declined by payment gateway'}`);
    }

    flowStepsCompleted.push(`4. Payment succeeded via gateway (Transaction: ${paymentResult.transactionId})`);

    // =========================================================================
    // STEP 5: If payment succeeds -> Execute ACID Database Transaction on Primary
    // =========================================================================
    const paymentId = uuidv4();
    let orderRecord: any = null;

    try {
      await db.transaction(async (tx) => {
        // 5a. Create Order
        orderRecord = await tx.order.create({
          data: {
            id: orderId,
            userId,
            totalAmount: new Prisma.Decimal(cart.totalAmount),
            status: OrderStatus.PAID,
            shippingAddress:
              typeof params.shippingAddress === 'object'
                ? params.shippingAddress
                : { address: params.shippingAddress },
            items: {
              create: cart.items.map((item) => ({
                id: uuidv4(),
                productId: item.productId,
                quantity: item.quantity,
                priceAtPurchase: new Prisma.Decimal(item.currentPrice),
              })),
            },
          },
          include: {
            items: {
              include: { product: true },
            },
          },
        });

        // 5b. Create Payment Record
        await tx.payment.create({
          data: {
            id: paymentId,
            orderId,
            transactionId: paymentResult.transactionId,
            provider,
            amount: new Prisma.Decimal(paymentResult.amount),
            status: PaymentStatus.SUCCESS,
            idempotencyKey,
          },
        });

        // 5c. Permanently deduct Inventory stock on PostgreSQL Primary (optimistic lock update)
        for (const res of acquiredReservations) {
          await tx.inventory.updateMany({
            where: { productId: res.productId },
            data: {
              reservedStock: { decrement: res.quantity },
              version: { increment: 1 },
            },
          });
        }
      });

      flowStepsCompleted.push('5. Executed ACID transaction on PostgreSQL Primary (Created Order, OrderItems, Payment & finalized Inventory)');
      logger.info(`[Checkout Step 5] ACID transaction committed on PostgreSQL Primary for Order: ${orderId}`);
    } catch (err: any) {
      logger.error(`[Checkout Step 5 Failed] ACID transaction failed: ${err.message}`, { error: err.stack });
      // In case of database failure, release Redis locks
      for (const res of acquiredReservations) {
        await inventoryService.releaseReservation(res.productId, res.reservationId, res.quantity).catch(() => {});
      }
      throw new Error(`Failed to commit order transaction: ${err.message}`);
    }

    // =========================================================================
    // STEP 6: Confirm reservations, clear Redis cart & publish RabbitMQ events
    // =========================================================================
    for (const res of acquiredReservations) {
      await inventoryService.confirmReservation(res.productId, res.reservationId, res.quantity, orderId).catch(() => {});
    }

    // Clear active Redis cart
    await cartService.clearCart(userId);
    flowStepsCompleted.push('6. Cleared Redis shopping cart and finalized stock locks');

    // Publish ORDER_PLACED event immediately after checkout transaction commits
    await rabbitMQManager.publishOrderPlaced({
      orderId,
      userEmail,
      items: cart.items.map((it) => ({
        productId: it.productId,
        name: it.name,
        quantity: it.quantity,
        priceAtPurchase: it.currentPrice,
      })),
      totalAmount: cart.totalAmount,
      transactionId: paymentResult.transactionId,
      shippingAddress: params.shippingAddress,
      timestamp: new Date().toISOString(),
    });

    // Publish legacy topic events for backward compatibility
    await rabbitMQManager.publishEvent('order.created', {
      orderId,
      userId,
      userEmail,
      items: cart.items,
      totalAmount: cart.totalAmount,
      shippingAddress: params.shippingAddress,
      timestamp: new Date().toISOString(),
    });

    await rabbitMQManager.publishEvent('payment.completed', {
      paymentId,
      orderId,
      amount: cart.totalAmount,
      currency: 'INR',
      userEmail,
      gatewayTransactionId: paymentResult.transactionId,
      provider,
      timestamp: new Date().toISOString(),
    });

    flowStepsCompleted.push('7. Published order.created & payment.completed events to RabbitMQ for asynchronous worker processing');
    logger.info(`[Checkout Step 7] Dispatched RabbitMQ events for Order: ${orderId}`);

    // Return full checkout payload
    const itemsDetail: OrderItemDetail[] = (orderRecord?.items || cart.items).map((it: any) => ({
      id: it.id || uuidv4(),
      productId: it.productId,
      name: it.product?.name || it.name,
      quantity: it.quantity,
      priceAtPurchase: Number(it.priceAtPurchase || it.currentPrice),
      subtotal: Math.round(Number(it.priceAtPurchase || it.currentPrice) * it.quantity * 100) / 100,
    }));

    const orderDetail: OrderDetail = {
      id: orderId,
      userId,
      totalAmount: cart.totalAmount,
      status: OrderStatus.PAID,
      shippingAddress: params.shippingAddress,
      items: itemsDetail,
      payment: {
        id: paymentId,
        transactionId: paymentResult.transactionId,
        provider,
        amount: cart.totalAmount,
        status: PaymentStatus.SUCCESS,
        receiptUrl: paymentResult.receiptUrl,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return {
      order: orderDetail,
      payment: {
        transactionId: paymentResult.transactionId,
        provider,
        status: PaymentStatus.SUCCESS,
        amount: cart.totalAmount,
        currency: 'INR',
        receiptUrl: paymentResult.receiptUrl,
      },
      checkoutFlowSteps: flowStepsCompleted,
    };
  } finally {
    activeConcurrentCheckouts.dec();
  }
}

  /**
   * Get user's order history with pagination from PostgreSQL Read Replica
   */
  async getUserOrders(userId: string, page = 1, limit = 10): Promise<{ orders: OrderDetail[]; totalCount: number }> {
    let [records, totalCount] = await db.executeRead(async (prisma) => {
      return await Promise.all([
        prisma.order.findMany({
          where: { userId },
          include: {
            items: {
              include: { product: true },
            },
            payment: true,
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.order.count({ where: { userId } }),
      ]);
    });

    // Fallback to Primary DB if replica has 0 records (handles replication lag or standalone dev replica)
    if (totalCount === 0) {
      [records, totalCount] = await Promise.all([
        db.primary.order.findMany({
          where: { userId },
          include: {
            items: {
              include: { product: true },
            },
            payment: true,
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        db.primary.order.count({ where: { userId } }),
      ]);
    }

    const orders: OrderDetail[] = records.map((rec) => ({
      id: rec.id,
      userId: rec.userId,
      totalAmount: Number(rec.totalAmount),
      status: rec.status,
      shippingAddress: rec.shippingAddress,
      items: rec.items.map((it) => ({
        id: it.id,
        productId: it.productId,
        name: it.product?.name || 'Product',
        quantity: it.quantity,
        priceAtPurchase: Number(it.priceAtPurchase),
        subtotal: Math.round(Number(it.priceAtPurchase) * it.quantity * 100) / 100,
      })),
      payment: rec.payment
        ? {
            id: rec.payment.id,
            transactionId: rec.payment.transactionId,
            provider: rec.payment.provider,
            amount: Number(rec.payment.amount),
            status: rec.payment.status,
          }
        : null,
      createdAt: rec.createdAt.toISOString(),
      updatedAt: rec.updatedAt.toISOString(),
    }));

    return { orders, totalCount };
  }

  /**
   * Get single order details with ownership verification
   */
  async getOrderById(orderId: string, userId: string, userRole: Role = Role.CUSTOMER): Promise<OrderDetail | null> {
    let record = await db.executeRead(async (prisma) => {
      return await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          items: {
            include: { product: true },
          },
          payment: true,
        },
      });
    });

    // Fallback to Primary DB if replica has not yet replicated
    if (!record) {
      record = await db.primary.order.findUnique({
        where: { id: orderId },
        include: {
          items: {
            include: { product: true },
          },
          payment: true,
        },
      });
    }

    if (!record) return null;

    // Verify ownership unless Admin
    if (record.userId !== userId && userRole !== Role.ADMIN) {
      throw new Error('Forbidden: You do not have permission to view this order');
    }

    return {
      id: record.id,
      userId: record.userId,
      totalAmount: Number(record.totalAmount),
      status: record.status,
      shippingAddress: record.shippingAddress,
      items: record.items.map((it) => ({
        id: it.id,
        productId: it.productId,
        name: it.product?.name || 'Product',
        quantity: it.quantity,
        priceAtPurchase: Number(it.priceAtPurchase),
        subtotal: Math.round(Number(it.priceAtPurchase) * it.quantity * 100) / 100,
      })),
      payment: record.payment
        ? {
            id: record.payment.id,
            transactionId: record.payment.transactionId,
            provider: record.payment.provider,
            amount: Number(record.payment.amount),
            status: record.payment.status,
          }
        : null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }
}

export const ordersService = new OrdersService();
