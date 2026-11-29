import nodemailer, { Transporter } from 'nodemailer';
import { config } from '../config/env';
import { Logger } from '../utils/logger';
import { GeneratedInvoice, OrderPlacedPayload } from './invoiceGenerator';

export class NotificationService {
  private static transporter: Transporter | null = null;

  /**
   * Initialize or retrieve pre-configured Nodemailer transport (MailHog or Ethereal)
   */
  private static async getTransporter(): Promise<Transporter> {
    if (this.transporter) {
      return this.transporter;
    }

    try {
      // 1. Try MailHog SMTP server (docker container 'mailhog:1025')
      const host = config.smtp.host;
      const port = config.smtp.port;

      const transport = nodemailer.createTransport({
        host,
        port,
        secure: false,
        ignoreTLS: true,
        auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
        connectionTimeout: 3000,
      });

      // Verify connection
      await transport.verify();
      Logger.info(`[NotificationService] Connected to MailHog SMTP at ${host}:${port}`);
      this.transporter = transport;
      return this.transporter;
    } catch (err: any) {
      Logger.warn(`[NotificationService] Could not reach MailHog (${err.message}). Initializing Ethereal test account...`);

      // 2. Fallback to Ethereal Email test account
      try {
        const testAccount = await nodemailer.createTestAccount();
        Logger.info(`[NotificationService] Ethereal test account created: ${testAccount.user}`);

        this.transporter = nodemailer.createTransport({
          host: 'smtp.ethereal.email',
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass,
          },
        });
        return this.transporter;
      } catch (etherealErr: any) {
        Logger.error(`[NotificationService] Ethereal fallback failed: ${etherealErr.message}. Creating JSON transport.`);
        this.transporter = nodemailer.createTransport({
          jsonTransport: true,
        });
        return this.transporter;
      }
    }
  }

  /**
   * Send order confirmation email with formatted invoice attached
   */
  public static async sendOrderConfirmation(
    order: OrderPlacedPayload,
    invoice: GeneratedInvoice
  ): Promise<{ messageId: string; previewUrl?: string | false }> {
    Logger.info(`[NotificationService] Dispatching order confirmation email to: ${order.userEmail}...`);

    const transporter = await this.getTransporter();

    const emailHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
        <div style="background-color: #0284c7; padding: 24px; border-radius: 8px 8px 0 0; color: white;">
          <h2 style="margin: 0; font-size: 22px;">Thank you for your order!</h2>
          <p style="margin: 8px 0 0; opacity: 0.9; font-size: 14px;">Order #${order.orderId.substring(0, 8)} has been confirmed.</p>
        </div>
        
        <div style="padding: 24px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px; background: #ffffff;">
          <p style="font-size: 15px;">Hi there,</p>
          <p style="font-size: 14px; line-height: 1.6; color: #475569;">
            We've received your order and payment has been successfully authorized (Transaction: <code>${order.transactionId}</code>).
            Your official invoice receipt is attached to this email.
          </p>

          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin: 20px 0;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <strong>Order Total:</strong>
              <span style="font-weight: 700; color: #0284c7;">₹${Number(order.totalAmount).toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 13px; color: #64748b;">
              <span>Total Items:</span>
              <span>${order.items?.length || 1} item(s)</span>
            </div>
          </div>

          <p style="font-size: 12px; color: #94a3b8; margin-top: 30px;">
            If you have any questions, reply to this email or visit our Help Center.
          </p>
        </div>
      </div>
    `;

    const mailOptions = {
      from: config.smtp.from,
      to: order.userEmail,
      subject: `Order Confirmation #${order.orderId.substring(0, 8).toUpperCase()} - ShopScale`,
      html: emailHtml,
      attachments: [
        {
          filename: invoice.fileName,
          content: invoice.buffer,
          contentType: 'text/html',
        },
      ],
    };

    const info = await transporter.sendMail(mailOptions);
    const previewUrl = nodemailer.getTestMessageUrl(info);

    Logger.info(`[NotificationService] Email dispatched successfully! MessageID: ${info.messageId}`);
    if (previewUrl) {
      Logger.info(`[NotificationService] Ethereal Email Preview URL: ${previewUrl}`);
    } else {
      Logger.info(`[NotificationService] Email captured in MailHog Web Viewer at http://localhost:8025`);
    }

    return {
      messageId: info.messageId,
      previewUrl,
    };
  }
}
