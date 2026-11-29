import dotenv from 'dotenv';
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  serviceName: process.env.SERVICE_NAME || 'shopscale-backend-api',
  instanceId: process.env.INSTANCE_ID || `instance-${Math.random().toString(36).substring(7)}`,

  // Database
  database: {
    primaryUrl: process.env.DATABASE_PRIMARY_URL || 'postgres://postgres:postgres@localhost:5432/shopscale',
    replicaUrl: process.env.DATABASE_REPLICA_URL || 'postgres://postgres:postgres@localhost:5433/shopscale',
    poolMin: parseInt(process.env.DB_POOL_MIN || '2', 10),
    poolMax: parseInt(process.env.DB_POOL_MAX || '10', 10),
  },

  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    defaultTtl: parseInt(process.env.REDIS_DEFAULT_TTL || '3600', 10),
  },

  // RabbitMQ
  rabbitmq: {
    url: process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672',
    exchange: process.env.RABBITMQ_EXCHANGE || 'shopscale.events',
    queues: {
      orderPlaced: process.env.QUEUE_ORDER_PLACED || 'ORDER_PLACED',
      email: process.env.QUEUE_EMAIL || 'email_queue',
      invoice: process.env.QUEUE_INVOICE || 'invoice_queue',
    },
  },

  // Auth / JWT
  jwt: {
    secret: process.env.JWT_SECRET || 'shopscale-super-secret-jwt-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  // Payment Gateway
  payment: {
    mockServiceUrl: process.env.PAYMENT_MOCK_SERVICE_URL || 'http://localhost:5001',
    apiKey: process.env.PAYMENT_GATEWAY_KEY || 'sk_test_mock_shopscale_key',
  },
};
