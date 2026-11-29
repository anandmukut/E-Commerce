import http from 'http';
import client from 'prom-client';
import { Logger } from './logger';

// Collect runtime and system metrics for Worker
client.collectDefaultMetrics({ prefix: 'shopscale_worker_' });

// Custom Worker Metrics
export const workerJobsProcessedTotal = new client.Counter({
  name: 'worker_jobs_processed_total',
  help: 'Total number of background worker queue jobs processed',
  labelNames: ['queue', 'status'], // status: 'success', 'retry', 'dead_letter'
});

export const workerJobDurationSeconds = new client.Histogram({
  name: 'worker_job_duration_seconds',
  help: 'Duration of background worker jobs in seconds',
  labelNames: ['queue'],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10],
});

export const startMetricsServer = (port: number = 9102): http.Server => {
  const server = http.createServer(async (req, res) => {
    if (req.url === '/metrics') {
      try {
        res.setHeader('Content-Type', client.register.contentType);
        const metrics = await client.register.metrics();
        res.writeHead(200);
        res.end(metrics);
      } catch (err: any) {
        res.writeHead(500);
        res.end(err.message);
      }
      return;
    }

    if (req.url === '/health' || req.url === '/healthz') {
      res.setHeader('Content-Type', 'application/json');
      res.writeHead(200);
      res.end(JSON.stringify({ status: 'healthy', service: 'shopscale-worker' }));
      return;
    }

    res.writeHead(404);
    res.end('Not Found');
  });

  server.listen(port, () => {
    Logger.info(`[Metrics] Worker Prometheus metrics server listening on port ${port} (/metrics)`);
  });

  return server;
};
