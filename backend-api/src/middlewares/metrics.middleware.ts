import { Request, Response, NextFunction } from 'express';
import client from 'prom-client';

// Collect standard NodeJS and runtime metrics (GC, Memory, Event Loop, CPU)
client.collectDefaultMetrics({ prefix: 'shopscale_' });

// ============================================================================
// 1. HTTP Request Latency Histograms
// ============================================================================
export const httpRequestDurationHistogram = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds across endpoints',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
});

// Alias for backward compatibility
export const httpRequestDurationMicroseconds = httpRequestDurationHistogram;

// ============================================================================
// 2. HTTP Requests Total Counter (RPS by route/status)
// ============================================================================
export const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests processed by route and HTTP status code',
  labelNames: ['method', 'route', 'status_code'],
});

// ============================================================================
// 3. Active Concurrent Checkouts Gauge
// ============================================================================
export const activeConcurrentCheckouts = new client.Gauge({
  name: 'active_concurrent_checkouts',
  help: 'Current number of active concurrent checkout transactions executing in the system',
});

// ============================================================================
// 4. Redis Cache Hit & Miss Counters
// ============================================================================
export const redisCacheHitsTotal = new client.Counter({
  name: 'redis_cache_hits_total',
  help: 'Total count of Redis cache hits',
  labelNames: ['cache_key_type'],
});

export const redisCacheMissesTotal = new client.Counter({
  name: 'redis_cache_misses_total',
  help: 'Total count of Redis cache misses requiring database read replica query',
  labelNames: ['cache_key_type'],
});

// ============================================================================
// 5. Stock-Lock Contention & Acquisition Metrics
// ============================================================================
export const stockLockAttemptsTotal = new client.Counter({
  name: 'stock_lock_attempts_total',
  help: 'Total number of Redis distributed stock lock reservation attempts',
  labelNames: ['status'], // 'attempt', 'acquired', 'contended', 'failed'
});

export const stockLockContentionTotal = new client.Counter({
  name: 'stock_lock_contention_total',
  help: 'Total number of stock lock conflicts / contention incidents where inventory reservation was blocked',
  labelNames: ['product_id'],
});

export const stockLockAcquisitionDuration = new client.Histogram({
  name: 'stock_lock_acquisition_duration_seconds',
  help: 'Latency of stock lock acquisition and verification in seconds',
  labelNames: ['status'],
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
});

/**
 * Normalizes parameterized paths like /api/v1/orders/d183d219-9fa9-408a... into /api/v1/orders/:id
 * to prevent metric cardinality explosion in Prometheus.
 */
const normalizeRoute = (req: Request): string => {
  if (req.route && req.route.path) {
    return req.baseUrl + req.route.path;
  }
  let path = req.baseUrl || req.path || '/';
  // Replace UUIDs
  path = path.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id');
  // Replace numeric IDs
  path = path.replace(/\/(\d+)(\/|$)/g, '/:id$2');
  return path || 'unknown';
};

/**
 * Express middleware to track HTTP latency and request throughput
 */
export const metricsMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = process.hrtime();

  res.on('finish', () => {
    // Ignore internal scrape endpoint to prevent self-sampling loop
    if (req.path === '/metrics') return;

    const elapsed = process.hrtime(startTime);
    const durationInSeconds = elapsed[0] + elapsed[1] / 1e9;
    const route = normalizeRoute(req);
    const statusCode = res.statusCode.toString();

    httpRequestDurationHistogram
      .labels(req.method, route, statusCode)
      .observe(durationInSeconds);

    httpRequestsTotal
      .labels(req.method, route, statusCode)
      .inc();
  });

  next();
};

/**
 * Controller endpoint to expose Prometheus metrics
 */
export const getMetrics = async (_req: Request, res: Response): Promise<void> => {
  try {
    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
  } catch (err: any) {
    res.status(500).end(err.message);
  }
};
