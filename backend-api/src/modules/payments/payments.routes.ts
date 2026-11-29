import { Router } from 'express';
import { paymentsController } from './payments.controller';
import { validate } from '../../middlewares/validate.middleware';
import { ProcessPaymentSchema, PaymentWebhookSchema } from './payments.types';
import { authenticate } from '../../middlewares/auth.middleware';

const router = Router();

// Process payment directly
router.post('/charge', authenticate, validate(ProcessPaymentSchema), (req, res) =>
  paymentsController.process(req, res)
);

// Process payment alternative path
router.post('/process', authenticate, validate(ProcessPaymentSchema), (req, res) =>
  paymentsController.process(req, res)
);

// Get payment details
router.get('/:id', authenticate, (req, res) => paymentsController.getPayment(req, res));

// External Payment Gateway Webhook
router.post('/webhook', validate(PaymentWebhookSchema), (req, res) => paymentsController.webhook(req, res));

export default router;
