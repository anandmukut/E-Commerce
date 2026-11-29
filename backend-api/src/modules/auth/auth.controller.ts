import { Request, Response } from 'express';
import { authService } from './auth.service';
import { ResponseUtil } from '../../utils/apiResponse';

export class AuthController {
  async register(req: Request, res: Response): Promise<void> {
    try {
      const result = await authService.register(req.body);
      ResponseUtil.success(res, result, 'User registered successfully', 201);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }

  async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;
      const result = await authService.login(email, password);
      ResponseUtil.success(res, result, 'Authentication successful', 200);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 401);
    }
  }

  async refresh(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body;
      const tokens = await authService.refreshToken(refreshToken);
      ResponseUtil.success(res, tokens, 'Token refreshed successfully', 200);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 401);
    }
  }

  async me(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ResponseUtil.error(res, 'Unauthorized', 401);
        return;
      }
      const profile = await authService.getProfile(req.user.id);
      ResponseUtil.success(res, profile, 'Current user profile fetched successfully');
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }

  async logout(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (userId) {
        await authService.logout(userId, req.body?.refreshToken);
      }
      ResponseUtil.success(res, { loggedOut: true }, 'Successfully logged out and tokens revoked');
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }
}

export const authController = new AuthController();
