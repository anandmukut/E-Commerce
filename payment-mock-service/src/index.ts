import express, { Request, Response } from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const port = parseInt(process.env.PORT || '5001', 10);
const backendWebhookUrl = process.env.BACKEND_WEBHOOK_URL || 'http://nginx/api/v1/payments/webhook';

// In-memory idempotency cache for the mock gateway
const idempotencyStore = new Map<string, any>();

app.use(cors());
app.use(express.json());

// Request logger
app.use((req, _res, next) => {
  console.log(`[PAYMENT-MOCK] ${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    service: 'payment-mock-service',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Modular Mock Gateway Charge Endpoint
 * Accepts: amount, orderId, idempotencyKey
 * Simulates: network latency (200ms) and idempotency enforcement
 */
app.post('/v1/charges', async (req: Request, res: Response) => {
  const { orderId, amount, currency, idempotencyKey, simulateFailure } = req.body;
  const headerIdempotencyKey = req.headers['idempotency-key'] as string;
  const effectiveIdempotencyKey = idempotencyKey || headerIdempotencyKey;

  if (!orderId || amount === undefined || amount === null) {
    res.status(400).json({ error: 'Missing required parameters: orderId, amount' });
    return;
  }

  // Check idempotency cache
  if (effectiveIdempotencyKey && idempotencyStore.has(effectiveIdempotencyKey)) {
    console.log(`[PAYMENT-MOCK] Idempotency cache HIT for key: ${effectiveIdempotencyKey}`);
    res.status(200).json(idempotencyStore.get(effectiveIdempotencyKey));
    return;
  }

  // Artificial network latency simulation (200ms)
  await new Promise((resolve) => setTimeout(resolve, 200));

  // Failure simulation trigger
  const failTrigger =
    simulateFailure === true ||
    req.headers['x-mock-fail'] === 'true' ||
    amount === 9999.99; // convention for testing failures

  if (failTrigger) {
    console.warn(`[PAYMENT-MOCK] Simulating payment FAILURE for Order: ${orderId}`);
    const failureResponse = {
      transactionId: `tx_failed_${uuidv4().substring(0, 12)}`,
      chargeId: `ch_failed_${uuidv4().substring(0, 8)}`,
      orderId,
      amount,
      currency: currency || 'INR',
      status: 'FAILED',
      errorMessage: 'Declined: Card has insufficient funds or was rejected by card issuer.',
      idempotencyKey: effectiveIdempotencyKey,
      createdAt: new Date().toISOString(),
    };

    if (effectiveIdempotencyKey) {
      idempotencyStore.set(effectiveIdempotencyKey, failureResponse);
    }

    res.status(402).json(failureResponse);
    return;
  }

  const transactionId = `tx_mock_${uuidv4().substring(0, 16)}`;
  const chargeId = `ch_${uuidv4().substring(0, 12)}`;
  console.log(`[PAYMENT-MOCK] Processed charge ${transactionId} for order ${orderId} (${currency || 'INR'} ${amount})`);

  const successResponse = {
    transactionId,
    chargeId,
    orderId,
    amount,
    currency: currency || 'INR',
    status: 'SUCCESS',
    idempotencyKey: effectiveIdempotencyKey,
    receiptUrl: `https://mockpay.shopscale.io/receipts/${transactionId}`,
    createdAt: new Date().toISOString(),
  };

  if (effectiveIdempotencyKey) {
    idempotencyStore.set(effectiveIdempotencyKey, successResponse);
  }

  res.status(200).json(successResponse);
});

// Refunds endpoint
app.post('/v1/refunds', (req: Request, res: Response) => {
  const { transactionId, amount } = req.body;
  const refundId = `re_mock_${uuidv4().substring(0, 12)}`;

  res.status(200).json({
    refundId,
    transactionId,
    amount,
    status: 'REFUNDED',
    createdAt: new Date().toISOString(),
  });
});

// Asynchronous Webhook Simulation trigger
app.post('/v1/webhooks/simulate', async (req: Request, res: Response) => {
  const { orderId, amount, chargeId } = req.body;
  const eventPayload = {
    eventId: `evt_${uuidv4()}`,
    eventType: 'charge.succeeded',
    chargeId: chargeId || `ch_${uuidv4().substring(0, 8)}`,
    orderId: orderId || `order_${uuidv4().substring(0, 8)}`,
    amount: amount || 100.0,
    status: 'succeeded',
  };

  try {
    const hookRes = await fetch(backendWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(eventPayload),
    });

    res.status(200).json({
      delivered: hookRes.ok,
      webhookStatus: hookRes.status,
      payload: eventPayload,
    });
  } catch (err: any) {
    res.status(502).json({
      delivered: false,
      error: err.message,
      payload: eventPayload,
    });
  }
});

app.listen(port, () => {
  console.log(`[PAYMENT-MOCK] Mock Payment Gateway running on port ${port}`);
});
