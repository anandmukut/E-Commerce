import { Router } from 'express';
import { authController } from './auth.controller';
import { validate } from '../../middlewares/validate.middleware';
import { RegisterSchema, LoginSchema, RefreshTokenSchema } from './auth.types';
import { authenticate } from '../../middlewares/auth.middleware';

const router = Router();

// POST /api/v1/auth/register - Register new customer or admin
router.post('/register', validate(RegisterSchema), (req, res) => authController.register(req, res));

// POST /api/v1/auth/login - User authentication & token issuance
router.post('/login', validate(LoginSchema), (req, res) => authController.login(req, res));

// POST /api/v1/auth/refresh - Stateless JWT token refresh
router.post('/refresh', validate(RefreshTokenSchema), (req, res) => authController.refresh(req, res));

// GET /api/v1/auth/me - Current user profile
router.get('/me', authenticate, (req, res) => authController.me(req, res));

// POST /api/v1/auth/logout - Token revocation
router.post('/logout', authenticate, (req, res) => authController.logout(req, res));

export default router;
