import { Request, Response } from 'express';
import { inventoryService } from './inventory.service';
import { ResponseUtil } from '../../utils/apiResponse';

export class InventoryController {
  async getStock(req: Request, res: Response): Promise<void> {
    try {
      const stock = await inventoryService.getStock(req.params.productId);
      ResponseUtil.success(res, stock, 'Inventory balance retrieved');
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }

  async reserve(req: Request, res: Response): Promise<void> {
    try {
      const { productId, quantity, orderId } = req.body;
      const userId = req.user?.id;
      const result = await inventoryService.reserveStock(productId, quantity, orderId, userId);
      ResponseUtil.success(
        res,
        result,
        `Stock reserved successfully under 10-minute lock window (${result.checkoutWindowSeconds}s)`,
        200
      );
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }

  async release(req: Request, res: Response): Promise<void> {
    try {
      const { productId, reservationId, quantity } = req.body;
      const released = await inventoryService.releaseReservation(productId, reservationId, quantity);
      if (released) {
        ResponseUtil.success(res, { released: true, reservationId }, 'Stock reservation released successfully', 200);
      } else {
        ResponseUtil.error(res, 'Failed to release reservation', 400);
      }
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }

  async confirm(req: Request, res: Response): Promise<void> {
    try {
      const { productId, reservationId, quantity, orderId } = req.body;
      const confirmed = await inventoryService.confirmReservation(productId, reservationId, quantity, orderId);
      if (confirmed) {
        ResponseUtil.success(res, { confirmed: true, reservationId }, 'Stock reservation confirmed and finalized', 200);
      } else {
        ResponseUtil.error(res, 'Failed to confirm reservation', 400);
      }
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }

  async restock(req: Request, res: Response): Promise<void> {
    try {
      const { productId, quantity } = req.body;
      const result = await inventoryService.restock(productId, quantity);
      ResponseUtil.success(res, result, 'Stock replenished and cache invalidated successfully', 200);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }
}

export const inventoryController = new InventoryController();
