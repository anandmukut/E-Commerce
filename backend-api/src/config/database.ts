import { Pool, QueryResult, QueryResultRow } from 'pg';
import { config } from './env';
import { logger } from '../utils/logger';

class DatabaseManager {
  private primaryPool: Pool;
  private replicaPool: Pool;

  constructor() {
    this.primaryPool = new Pool({
      connectionString: config.database.primaryUrl,
      min: config.database.poolMin,
      max: config.database.poolMax,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    this.replicaPool = new Pool({
      connectionString: config.database.replicaUrl,
      min: config.database.poolMin,
      max: config.database.poolMax,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    this.primaryPool.on('error', (err) => {
      logger.error('Unexpected error on primary PostgreSQL pool client', { error: err.message });
    });

    this.replicaPool.on('error', (err) => {
      logger.warn('Unexpected error on replica PostgreSQL pool client, falling back to primary', { error: err.message });
    });
  }

  public getPrimaryPool(): Pool {
    return this.primaryPool;
  }

  public getReplicaPool(): Pool {
    return this.replicaPool;
  }

  /**
   * Execute write queries on primary node
   */
  public async queryWrite<R extends QueryResultRow = any>(
    text: string,
    params?: any[]
  ): Promise<QueryResult<R>> {
    const start = Date.now();
    const client = await this.primaryPool.connect();
    try {
      const res = await client.query<R>(text, params);
      const duration = Date.now() - start;
      logger.debug('Executed write query', { text, duration, rows: res.rowCount });
      return res;
    } finally {
      client.release();
    }
  }

  /**
   * Execute read queries routed to read replica, with primary fallback
   */
  public async queryRead<R extends QueryResultRow = any>(
    text: string,
    params?: any[]
  ): Promise<QueryResult<R>> {
    const start = Date.now();
    try {
      const client = await this.replicaPool.connect();
      try {
        const res = await client.query<R>(text, params);
        const duration = Date.now() - start;
        logger.debug('Executed read query on replica', { text, duration, rows: res.rowCount });
        return res;
      } finally {
        client.release();
      }
    } catch (err: any) {
      logger.warn('Replica read failed, falling back to primary database', { error: err.message });
      return this.queryWrite<R>(text, params);
    }
  }

  /**
   * Health checks
   */
  public async healthCheck(): Promise<{ primary: boolean; replica: boolean }> {
    let primaryHealthy = false;
    let replicaHealthy = false;

    try {
      const pRes = await this.primaryPool.query('SELECT 1 as alive');
      primaryHealthy = pRes.rowCount ? pRes.rowCount > 0 : false;
    } catch (e) {
      primaryHealthy = false;
    }

    try {
      const rRes = await this.replicaPool.query('SELECT 1 as alive');
      replicaHealthy = rRes.rowCount ? rRes.rowCount > 0 : false;
    } catch (e) {
      replicaHealthy = false;
    }

    return { primary: primaryHealthy, replica: replicaHealthy };
  }

  public async close(): Promise<void> {
    await this.primaryPool.end();
    await this.replicaPool.end();
  }
}

export const db = new DatabaseManager();
