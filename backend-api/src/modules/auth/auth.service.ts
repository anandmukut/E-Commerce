import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../../config/env';
import { db } from '../../config/db';
import { redisManager } from '../../config/redis';
import { logger } from '../../utils/logger';
import { AuthResponse, AuthTokens, UserResponse } from './auth.types';
import { Role } from '@prisma/client';

export class AuthService {
  private readonly REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 3600; // 7 days

  /**
   * Generate access and refresh token pair and persist refresh token in Redis
   */
  private async generateTokens(user: { id: string; email: string; name: string; role: Role }): Promise<AuthTokens> {
    const tokenId = uuidv4();

    const accessPayload = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenType: 'access',
    };

    const refreshPayload = {
      id: user.id,
      tokenId,
      tokenType: 'refresh',
    };

    const accessSignOptions: SignOptions = {
      expiresIn: config.jwt.expiresIn as any,
    };

    const refreshSignOptions: SignOptions = {
      expiresIn: config.jwt.refreshExpiresIn as any,
    };

    const accessToken = jwt.sign(accessPayload, config.jwt.secret, accessSignOptions);
    const refreshToken = jwt.sign(refreshPayload, config.jwt.secret, refreshSignOptions);

    // Store active refresh token in Redis for revocation / rotation verification across replicas
    const redisKey = `refresh_token:${user.id}:${tokenId}`;
    await redisManager.set(redisKey, { active: true, createdAt: new Date().toISOString() }, this.REFRESH_TOKEN_TTL_SECONDS);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: config.jwt.expiresIn,
    };
  }

  /**
   * Register a new user in PostgreSQL Primary DB
   */
  async register(data: { name: string; email: string; password: string; role?: Role }): Promise<AuthResponse> {
    const normalizedEmail = data.email.toLowerCase().trim();

    // Check if user already exists
    const existingUser = await db.executeRead(async (prisma) => {
      return await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
    });

    if (existingUser) {
      throw new Error('A user with this email address already exists');
    }

    // Salt and hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.password, salt);
    const role = data.role || Role.CUSTOMER;

    // Persist new user in PostgreSQL Primary DB
    const created = await db.executeWrite(async (prisma) => {
      return await prisma.user.create({
        data: {
          name: data.name.trim(),
          email: normalizedEmail,
          passwordHash,
          role,
        },
      });
    });

    logger.info(`User registered successfully: ${created.email} (${created.role})`, { userId: created.id });

    const tokens = await this.generateTokens(created);

    return {
      user: {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
        createdAt: created.createdAt.toISOString(),
      },
      tokens,
    };
  }

  /**
   * User login with credential validation against Read Replica
   */
  async login(email: string, password: string): Promise<AuthResponse> {
    const normalizedEmail = email.toLowerCase().trim();

    // Query user record from PostgreSQL Read Replica with Primary fallback
    let user = await db.executeRead(async (prisma) => {
      return await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
    });

    if (!user) {
      user = await db.primary.user.findUnique({
        where: { email: normalizedEmail },
      });
    }

    if (!user) {
      throw new Error('Invalid email or password');
    }

    // Compare bcrypt password hash
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new Error('Invalid email or password');
    }

    logger.info(`User authenticated: ${user.email}`, { userId: user.id });

    const tokens = await this.generateTokens(user);

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
      },
      tokens,
    };
  }

  /**
   * Refresh JWT token using a valid Refresh Token
   */
  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    let decoded: any;
    try {
      decoded = jwt.verify(refreshToken, config.jwt.secret);
    } catch (err: any) {
      throw new Error('Invalid or expired refresh token');
    }

    if (!decoded || decoded.tokenType !== 'refresh' || !decoded.id || !decoded.tokenId) {
      throw new Error('Malformed refresh token');
    }

    // Check if refresh token is active in Redis (revocation check)
    const redisKey = `refresh_token:${decoded.id}:${decoded.tokenId}`;
    const tokenRecord = await redisManager.get(redisKey);
    if (!tokenRecord) {
      throw new Error('Refresh token has been revoked or expired');
    }

    // Invalidate old refresh token (Token Rotation)
    await redisManager.del(redisKey);

    // Fetch fresh user record from Read Replica
    const user = await db.executeRead(async (prisma) => {
      return await prisma.user.findUnique({
        where: { id: decoded.id },
      });
    });

    if (!user) {
      throw new Error('User no longer exists');
    }

    // Issue newly rotated tokens
    return await this.generateTokens(user);
  }

  /**
   * Get user profile details
   */
  async getProfile(userId: string): Promise<UserResponse & { orderCount: number }> {
    const user = await db.executeRead(async (prisma) => {
      return await prisma.user.findUnique({
        where: { id: userId },
        include: {
          _count: {
            select: { orders: true },
          },
        },
      });
    });

    if (!user) {
      throw new Error('User profile not found');
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      orderCount: user._count.orders,
      createdAt: user.createdAt.toISOString(),
    };
  }

  /**
   * Log out user by revoking refresh token
   */
  async logout(userId: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      try {
        const decoded = jwt.decode(refreshToken) as any;
        if (decoded?.tokenId) {
          await redisManager.del(`refresh_token:${userId}:${decoded.tokenId}`);
        }
      } catch {
        // ignore
      }
    }
    // Also pattern clean any active refresh tokens for this user
    await redisManager.delByPattern(`refresh_token:${userId}:*`);
    logger.info(`User logged out, refresh tokens revoked: ${userId}`);
  }
}

export const authService = new AuthService();
