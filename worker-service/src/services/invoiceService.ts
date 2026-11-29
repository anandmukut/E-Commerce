import { Logger } from '../utils/logger';

export interface InvoiceGenerationPayload {
  paymentId: string;
  orderId: string;
  amount: number;
  currency: string;
  userEmail: string;
  gatewayTransactionId?: string;
}

export class InvoiceService {
  async generateInvoicePdf(payload: InvoiceGenerationPayload): Promise<{ invoiceId: string; fileUrl: string }> {
    Logger.info(`[InvoiceService] Generating PDF invoice for Order: ${payload.orderId}...`);

    // Simulate PDF generation calculation and object storage upload (S3/GCS)
    await new Promise((resolve) => setTimeout(resolve, 500));

    const invoiceId = `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const fileUrl = `https://cdn.shopscale.io/invoices/${invoiceId}.pdf`;

    Logger.info(`[InvoiceService] PDF invoice generated successfully: ${invoiceId}`, {
      invoiceId,
      orderId: payload.orderId,
      amount: `${payload.currency} ${payload.amount}`,
      fileUrl,
    });

    return { invoiceId, fileUrl };
  }
}

export const invoiceService = new InvoiceService();
