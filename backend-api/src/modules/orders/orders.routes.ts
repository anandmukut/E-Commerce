import { Router } from 'express';
import { ordersController } from './orders.controller';
import { validate } from '../../middlewares/validate.middleware';
import { CheckoutSchema, QueryOrdersSchema } from './orders.types';
import { authenticate } from '../../middlewares/auth.middleware';

const router = Router();

// POST /api/v1/orders/checkout - Complete 7-step HLD checkout transaction flow
router.post('/checkout', authenticate, validate(CheckoutSchema), (req, res) =>
  ordersController.checkout(req, res)
);

// GET /api/v1/orders - View user's order history
router.get('/', authenticate, validate(QueryOrdersSchema), (req, res) =>
  ordersController.list(req, res)
);

// GET /api/v1/orders/:id - Track specific order by ID
router.get('/:id', authenticate, (req, res) => ordersController.getById(req, res));

export default router;
