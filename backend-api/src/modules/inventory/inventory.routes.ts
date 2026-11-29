import { Router } from 'express';
import { inventoryController } from './inventory.controller';
import { validate } from '../../middlewares/validate.middleware';
import {
  ReserveStockSchema,
  ReleaseReservationSchema,
  ConfirmReservationSchema,
  RestockSchema,
} from './inventory.types';
import { authenticate, authorize } from '../../middlewares/auth.middleware';

const router = Router();

// GET /api/v1/inventory/:productId - Live stock check
router.get('/:productId', (req, res) => inventoryController.getStock(req, res));

// POST /api/v1/inventory/reserve - Atomic stock reservation with 10-minute lock window
router.post(
  '/reserve',
  authenticate,
  validate(ReserveStockSchema),
  (req, res) => inventoryController.reserve(req, res)
);

// POST /api/v1/inventory/release - Release reservation (e.g. checkout cancelled or timed out)
router.post(
  '/release',
  authenticate,
  validate(ReleaseReservationSchema),
  (req, res) => inventoryController.release(req, res)
);

// POST /api/v1/inventory/confirm - Confirm reservation upon successful payment
router.post(
  '/confirm',
  authenticate,
  validate(ConfirmReservationSchema),
  (req, res) => inventoryController.confirm(req, res)
);

// POST /api/v1/inventory/restock - Replenish inventory (Admin only)
router.post(
  '/restock',
  authenticate,
  authorize(['ADMIN']),
  validate(RestockSchema),
  (req, res) => inventoryController.restock(req, res)
);

export default router;
