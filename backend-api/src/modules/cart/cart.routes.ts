import { Router } from 'express';
import { cartController } from './cart.controller';
import { validate } from '../../middlewares/validate.middleware';
import { AddCartItemSchema, UpdateCartItemQuantitySchema, RemoveCartItemSchema } from './cart.types';

const router = Router();

// GET /api/v1/cart - View cart with live price and stock validation
router.get('/', (req, res) => cartController.getCart(req, res));

// POST /api/v1/cart/items - Add item to cart
router.post('/items', validate(AddCartItemSchema), (req, res) => cartController.addItem(req, res));

// PATCH or PUT /api/v1/cart/items/:productId - Update item quantity
router.patch('/items/:productId', validate(UpdateCartItemQuantitySchema), (req, res) =>
  cartController.updateQuantity(req, res)
);
router.put('/items/:productId', validate(UpdateCartItemQuantitySchema), (req, res) =>
  cartController.updateQuantity(req, res)
);

// DELETE /api/v1/cart/items/:productId - Remove item from cart
router.delete('/items/:productId', validate(RemoveCartItemSchema), (req, res) =>
  cartController.removeItem(req, res)
);

// DELETE /api/v1/cart - Clear active user cart
router.delete('/', (req, res) => cartController.clearCart(req, res));

export default router;
