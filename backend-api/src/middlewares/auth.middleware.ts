import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { ResponseUtil } from '../utils/apiResponse';
import { Role } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Authenticate incoming request using stateless JWT across all 3 API replicas
 */
export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    ResponseUtil.error(res, 'Authentication token missing or invalid', 401);
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as any;
    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name || 'User',
      role: (decoded.role?.toUpperCase() === 'ADMIN' ? Role.ADMIN : Role.CUSTOMER),
    };
    next();
  } catch (err: any) {
    ResponseUtil.error(res, 'Invalid or expired authentication token', 401, {
      expired: err.name === 'TokenExpiredError',
    });
  }
};

/**
 * Role-Based Access Control (RBAC) middleware (e.g. CUSTOMER vs ADMIN)
 */
export const authorize = (allowedRoles: (Role | 'CUSTOMER' | 'ADMIN' | 'customer' | 'admin' | string)[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      ResponseUtil.error(res, 'Unauthorized: User not authenticated', 401);
      return;
    }

    const normalizedAllowed = allowedRoles.map((r) => r.toString().toUpperCase());
    const userRole = req.user.role.toString().toUpperCase();

    if (!normalizedAllowed.includes(userRole)) {
      ResponseUtil.error(
        res,
        `Forbidden: Role '${req.user.role}' does not have sufficient permissions for this resource`,
        403
      );
      return;
    }

    next();
  };
};
