import dotenv from 'dotenv';
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  workerName: process.env.WORKER_NAME || 'shopscale-worker',
  rabbitmq: {
    url: process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672',
    exchange: process.env.RABBITMQ_EXCHANGE || 'shopscale.events',
    queues: {
      orderPlaced: process.env.QUEUE_ORDER_PLACED || 'ORDER_PLACED',
      email: process.env.QUEUE_EMAIL || 'email_queue',
      invoice: process.env.QUEUE_INVOICE || 'invoice_queue',
    },
    prefetch: parseInt(process.env.RABBITMQ_PREFETCH || '10', 10),
  },
  smtp: {
    host: process.env.SMTP_HOST || 'mailhog',
    port: parseInt(process.env.SMTP_PORT || '1025', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.FROM_EMAIL || 'ShopScale <orders@shopscale.io>',
  },
};
