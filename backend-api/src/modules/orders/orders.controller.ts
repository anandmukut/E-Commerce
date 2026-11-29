import { Request, Response } from 'express';
import { ordersService } from './orders.service';
import { ResponseUtil } from '../../utils/apiResponse';

export class OrdersController {
  async checkout(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ResponseUtil.error(res, 'Authentication required to checkout', 401);
        return;
      }

      const userId = req.user.id;
      const userEmail = req.user.email;
      const result = await ordersService.checkout(userId, userEmail, req.body);

      ResponseUtil.success(res, result, 'Order checkout successfully completed across 7-step HLD flow', 201);
    } catch (err: any) {
      const isPaymentFail = err.message.includes('Payment processing failed') || err.message.includes('declined');
      const statusCode = isPaymentFail ? 402 : 400;
      ResponseUtil.error(res, err.message, statusCode);
    }
  }

  async list(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ResponseUtil.error(res, 'Authentication required', 401);
        return;
      }

      const { page, limit } = req.query as any;
      const result = await ordersService.getUserOrders(
        req.user.id,
        page ? Number(page) : 1,
        limit ? Number(limit) : 10
      );

      ResponseUtil.success(res, result, 'User order history retrieved');
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ResponseUtil.error(res, 'Authentication required', 401);
        return;
      }

      const order = await ordersService.getOrderById(req.params.id, req.user.id, req.user.role);
      if (!order) {
        ResponseUtil.error(res, `Order '${req.params.id}' not found`, 404);
        return;
      }

      ResponseUtil.success(res, order, 'Order details retrieved');
    } catch (err: any) {
      const isForbidden = err.message.includes('Forbidden');
      ResponseUtil.error(res, err.message, isForbidden ? 403 : 500);
    }
  }
}

export const ordersController = new OrdersController();
