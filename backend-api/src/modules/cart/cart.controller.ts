import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { cartService } from './cart.service';
import { ResponseUtil } from '../../utils/apiResponse';
import { config } from '../../config/env';

export class CartController {
  private getUserId(req: Request): string {
    if (req.user?.id) {
      return req.user.id;
    }

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, config.jwt.secret) as any;
        if (decoded && decoded.id) {
          return decoded.id;
        }
      } catch {
        // fallback
      }
    }

    return (
      (req.headers['x-user-id'] as string) ||
      (req.headers['x-anonymous-user-id'] as string) ||
      'guest-session'
    );
  }

  async getCart(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const cart = await cartService.getCart(userId);
      ResponseUtil.success(res, cart, 'User cart retrieved with live price and stock validation');
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }

  async addItem(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const { productId, quantity } = req.body;
      const cart = await cartService.addItem(userId, productId, quantity || 1);
      ResponseUtil.success(res, cart, 'Item added to shopping cart', 200);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }

  async updateQuantity(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const { productId } = req.params;
      const { quantity } = req.body;
      const cart = await cartService.updateQuantity(userId, productId, quantity);
      ResponseUtil.success(res, cart, 'Cart item quantity updated', 200);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }

  async removeItem(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const { productId } = req.params;
      const cart = await cartService.removeItem(userId, productId);
      ResponseUtil.success(res, cart, 'Item removed from shopping cart', 200);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }

  async clearCart(req: Request, res: Response): Promise<void> {
    try {
      const userId = this.getUserId(req);
      await cartService.clearCart(userId);
      ResponseUtil.success(res, { cleared: true }, 'Shopping cart cleared', 200);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }
}

export const cartController = new CartController();
