import { Router } from 'express';
import authRoutes from './modules/auth/auth.routes';
import productRoutes from './modules/products/products.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import cartRoutes from './modules/cart/cart.routes';
import orderRoutes from './modules/orders/orders.routes';
import paymentRoutes from './modules/payments/payments.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);

router.get('/', (_req, res) => {
  res.json({
    service: 'ShopScale Backend API',
    version: 'v1.0.0',
    instanceId: process.env.INSTANCE_ID || 'standalone',
    status: 'online',
    endpoints: {
      auth: '/api/v1/auth',
      products: '/api/v1/products',
      inventory: '/api/v1/inventory',
      cart: '/api/v1/cart',
      orders: '/api/v1/orders',
      payments: '/api/v1/payments',
      metrics: '/metrics',
      health: '/health',
    },
  });
});

export default router;
