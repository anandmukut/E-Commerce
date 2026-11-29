import { PrismaClient, Prisma } from '@prisma/client';
import { logger } from '../utils/logger';

// Retrieve database URLs from environment
const primaryUrl =
  process.env.DATABASE_PRIMARY_URL ||
  process.env.DATABASE_URL ||
  'postgres://postgres:postgres@localhost:5432/shopscale';

const replicaUrl =
  process.env.DATABASE_REPLICA_URL ||
  primaryUrl;

// Prisma Client options with query logging in development
const createPrismaOptions = (datasourceUrl: string, instanceName: string): Prisma.PrismaClientOptions => ({
  datasources: {
    db: {
      url: datasourceUrl,
    },
  },
  log:
    process.env.NODE_ENV === 'development'
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'stdout', level: 'error' },
          { emit: 'stdout', level: 'warn' },
        ]
      : [{ emit: 'stdout', level: 'error' }],
});

/**
 * Database Connection Manager
 * Routes WRITE operations to PostgreSQL Primary and READ operations to PostgreSQL Read Replica.
 * Includes automatic read fallback to Primary when replica is unavailable.
 */
class DatabaseManager {
  private static instance: DatabaseManager;

  public readonly writeClient: PrismaClient;
  public readonly readClient: PrismaClient;

  // Convenient aliases
  public get write(): PrismaClient {
    return this.writeClient;
  }

  public get read(): PrismaClient {
    return this.readClient;
  }

  public get primary(): PrismaClient {
    return this.writeClient;
  }

  public get replica(): PrismaClient {
    return this.readClient;
  }

  private constructor() {
    this.writeClient = new PrismaClient(createPrismaOptions(primaryUrl, 'Primary'));
    this.readClient = new PrismaClient(createPrismaOptions(replicaUrl, 'ReadReplica'));

    if (process.env.NODE_ENV === 'development') {
      (this.writeClient as any).$on?.('query', (e: any) => {
        logger.debug(`[DB-WRITE-PRIMARY] ${e.query} - ${e.duration}ms`);
      });
      (this.readClient as any).$on?.('query', (e: any) => {
        logger.debug(`[DB-READ-REPLICA] ${e.query} - ${e.duration}ms`);
      });
    }

    logger.info('DatabaseManager initialized with Primary and Read Replica connections');
  }

  public static getInstance(): DatabaseManager {
    if (!DatabaseManager.instance) {
      DatabaseManager.instance = new DatabaseManager();
    }
    return DatabaseManager.instance;
  }

  /**
   * Connect both clients
   */
  public async $connect(): Promise<void> {
    try {
      await Promise.all([this.writeClient.$connect(), this.readClient.$connect()]);
      logger.info('Successfully connected to PostgreSQL Primary and Read Replica');
    } catch (err: any) {
      logger.error('Database connection error during startup', { error: err.message });
      throw err;
    }
  }

  /**
   * Disconnect both clients cleanly on graceful shutdown
   */
  public async $disconnect(): Promise<void> {
    try {
      await Promise.all([this.writeClient.$disconnect(), this.readClient.$disconnect()]);
      logger.info('Cleanly disconnected PostgreSQL Primary and Read Replica clients');
    } catch (err: any) {
      logger.warn('Error disconnecting database clients', { error: err.message });
    }
  }

  /**
   * Execute a read operation on the Read Replica, with automatic fallback to Primary
   * if the replica fails, is lagging, or does not contain the recent write.
   */
  public async executeRead<T>(operation: (client: PrismaClient) => Promise<T>): Promise<T> {
    try {
      const result = await operation(this.readClient);
      // Automatic fallback to Primary if replica returns null/undefined (handles replication lag)
      if (result === null || result === undefined) {
        return await operation(this.writeClient);
      }
      return result;
    } catch (error: any) {
      logger.warn('Read replica operation failed, falling back to Primary DB', {
        error: error.message,
      });
      return await operation(this.writeClient);
    }
  }

  /**
   * Execute a write operation on the Primary DB
   */
  public async executeWrite<T>(operation: (client: PrismaClient) => Promise<T>): Promise<T> {
    return await operation(this.writeClient);
  }

  /**
   * Execute an atomic interactive transaction on the Primary DB
   */
  public async transaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: { maxWait?: number; timeout?: number; isolationLevel?: Prisma.TransactionIsolationLevel }
  ): Promise<T> {
    return await this.writeClient.$transaction(fn, options);
  }

  /**
   * Healthcheck for both nodes
   */
  public async healthCheck(): Promise<{
    primary: boolean;
    replica: boolean;
    status: 'healthy' | 'degraded' | 'unhealthy';
  }> {
    let primaryHealthy = false;
    let replicaHealthy = false;

    try {
      await this.writeClient.$queryRaw`SELECT 1 as alive`;
      primaryHealthy = true;
    } catch {
      primaryHealthy = false;
    }

    try {
      await this.readClient.$queryRaw`SELECT 1 as alive`;
      replicaHealthy = true;
    } catch {
      replicaHealthy = false;
    }

    const status = primaryHealthy && replicaHealthy ? 'healthy' : primaryHealthy ? 'degraded' : 'unhealthy';

    return {
      primary: primaryHealthy,
      replica: replicaHealthy,
      status,
    };
  }
}

export const db = DatabaseManager.getInstance();
export default db;
