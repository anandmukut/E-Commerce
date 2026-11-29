import { Logger } from '../utils/logger';

export interface OrderEmailPayload {
  orderId: string;
  userEmail: string;
  totalAmount: number;
  items: Array<{ productId: string; name: string; quantity: number; price: number }>;
  shippingAddress: string;
}

export class EmailService {
  async sendOrderConfirmationEmail(payload: OrderEmailPayload): Promise<boolean> {
    Logger.info(`[EmailService] Rendering order confirmation template for ${payload.userEmail}...`);

    // Simulate async email sending delay (SMTP/SendGrid/SES)
    await new Promise((resolve) => setTimeout(resolve, 300));

    Logger.info(`[EmailService] Email dispatched successfully to: ${payload.userEmail}`, {
      orderId: payload.orderId,
      itemCount: payload.items?.length,
      totalAmount: payload.totalAmount,
    });

    return true;
  }
}

export const emailService = new EmailService();
