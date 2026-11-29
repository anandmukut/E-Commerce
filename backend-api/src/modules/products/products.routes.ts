import { Router } from 'express';
import { productsController } from './products.controller';
import { validate } from '../../middlewares/validate.middleware';
import {
  QueryProductsSchema,
  CreateProductSchema,
  UpdateProductSchema,
  PatchProductSchema,
} from './products.types';
import { authenticate, authorize } from '../../middlewares/auth.middleware';

const router = Router();

// Public: Browse products (with pagination, search, category filter, and price sorting)
router.get('/', validate(QueryProductsSchema), (req, res) => productsController.list(req, res));

// Public: View product details with real-time inventory status
router.get('/:id', (req, res) => productsController.getById(req, res));

// Admin CRUD: Create product
router.post(
  '/',
  authenticate,
  authorize(['ADMIN']),
  validate(CreateProductSchema),
  (req, res) => productsController.create(req, res)
);

// Admin CRUD: Full update
router.put(
  '/:id',
  authenticate,
  authorize(['ADMIN']),
  validate(UpdateProductSchema),
  (req, res) => productsController.update(req, res)
);

// Admin CRUD: Partial update
router.patch(
  '/:id',
  authenticate,
  authorize(['ADMIN']),
  validate(PatchProductSchema),
  (req, res) => productsController.update(req, res)
);

// Admin CRUD: Delete / deactivate product
router.delete(
  '/:id',
  authenticate,
  authorize(['ADMIN']),
  (req, res) => productsController.delete(req, res)
);

export default router;
