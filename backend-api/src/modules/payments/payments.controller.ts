import { Request, Response } from 'express';
import { paymentsService } from './payments.service';
import { ResponseUtil } from '../../utils/apiResponse';

export class PaymentsController {
  async process(req: Request, res: Response): Promise<void> {
    try {
      const { orderId, amount, currency, idempotencyKey, provider, simulateFailure } = req.body;
      const userEmail = req.user?.email;

      const result = await paymentsService.processPayment({
        orderId,
        amount,
        currency,
        idempotencyKey,
        provider,
        userEmail,
        simulateFailure,
      });

      const statusCode = result.status === 'SUCCESS' ? 200 : 402;
      ResponseUtil.success(res, result, `Payment ${result.status.toLowerCase()}`, statusCode);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }

  async getPayment(req: Request, res: Response): Promise<void> {
    try {
      const payment = await paymentsService.getPayment(req.params.id);
      if (!payment) {
        ResponseUtil.error(res, 'Payment transaction not found', 404);
        return;
      }
      ResponseUtil.success(res, payment, 'Payment details retrieved');
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }

  async webhook(req: Request, res: Response): Promise<void> {
    try {
      await paymentsService.handleWebhook(req.body);
      ResponseUtil.success(res, { received: true }, 'Webhook callback processed successfully');
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }
}

export const paymentsController = new PaymentsController();
