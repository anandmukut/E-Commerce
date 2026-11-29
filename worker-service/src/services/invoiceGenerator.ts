import { Logger } from '../utils/logger';

export interface OrderPlacedPayload {
  eventType?: string;
  orderId: string;
  userEmail: string;
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    priceAtPurchase: number;
  }>;
  totalAmount: number;
  transactionId: string;
  shippingAddress?: any;
  timestamp?: string;
}

export interface GeneratedInvoice {
  invoiceId: string;
  orderId: string;
  fileName: string;
  htmlContent: string;
  buffer: Buffer;
  generatedAt: string;
}

export class InvoiceGenerator {
  /**
   * Generates a beautifully styled, print-ready HTML/PDF invoice receipt for the order
   */
  public static async generateInvoiceReceipt(order: OrderPlacedPayload): Promise<GeneratedInvoice> {
    Logger.info(`[InvoiceGenerator] Generating formatted invoice receipt for Order: ${order.orderId}...`);

    const invoiceId = `INV-${order.orderId.substring(0, 8).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const issueDate = new Date(order.timestamp || Date.now()).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const shipping =
      typeof order.shippingAddress === 'object' && order.shippingAddress !== null
        ? `${order.shippingAddress.street || ''}, ${order.shippingAddress.city || ''}, ${order.shippingAddress.state || ''} ${order.shippingAddress.postalCode || ''}, ${order.shippingAddress.country || ''}`
        : String(order.shippingAddress || 'Standard Delivery');

    // Build line items rows
    const itemRows = (order.items || [])
      .map((item, index) => {
        const itemTotal = (item.priceAtPurchase * item.quantity).toFixed(2);
        return `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 12px 16px; color: #64748b; font-size: 13px;">${index + 1}</td>
            <td style="padding: 12px 16px; font-weight: 500; color: #1e293b;">${item.name}</td>
            <td style="padding: 12px 16px; text-align: center; color: #475569;">${item.quantity}</td>
            <td style="padding: 12px 16px; text-align: right; color: #475569;">₹${Number(item.priceAtPurchase).toFixed(2)}</td>
            <td style="padding: 12px 16px; text-align: right; font-weight: 600; color: #0f172a;">₹${itemTotal}</td>
          </tr>
        `;
      })
      .join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Invoice - ${invoiceId}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #0f172a; }
          .container { max-width: 720px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
          .header { background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); padding: 32px; color: #ffffff; }
          .badge { background: #dcfce7; color: #15803d; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; letter-spacing: 0.05em; display: inline-block; }
          table { width: 100%; border-collapse: collapse; text-align: left; }
          th { background: #f1f5f9; padding: 12px 16px; font-size: 12px; font-weight: 600; color: #475569; text-transform: uppercase; letter-spacing: 0.05em; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
              <h1 style="margin: 0; font-size: 26px; font-weight: 800; letter-spacing: -0.02em;">ShopScale</h1>
              <span class="badge">Paid & Settled</span>
            </div>
            <p style="margin: 0; font-size: 14px; opacity: 0.9;">Official Tax Invoice & Payment Receipt</p>
          </div>

          <div style="padding: 32px;">
            <!-- Meta Details -->
            <div style="display: flex; justify-content: space-between; margin-bottom: 28px; font-size: 13px;">
              <div>
                <strong style="color: #64748b; text-transform: uppercase; font-size: 11px; letter-spacing: 0.05em;">Billed To:</strong>
                <p style="margin: 4px 0 0; font-weight: 600; font-size: 14px; color: #1e293b;">${order.userEmail}</p>
                <p style="margin: 4px 0 0; color: #64748b;">${shipping}</p>
              </div>
              <div style="text-align: right;">
                <p style="margin: 0;"><strong style="color: #64748b;">Invoice ID:</strong> <span style="font-family: monospace; font-weight: 600;">${invoiceId}</span></p>
                <p style="margin: 4px 0 0;"><strong style="color: #64748b;">Order ID:</strong> <span style="font-family: monospace;">${order.orderId}</span></p>
                <p style="margin: 4px 0 0;"><strong style="color: #64748b;">Date:</strong> ${issueDate}</p>
                <p style="margin: 4px 0 0;"><strong style="color: #64748b;">TxID:</strong> <span style="font-family: monospace; font-size: 11px;">${order.transactionId}</span></p>
              </div>
            </div>

            <!-- Items Table -->
            <table style="margin-bottom: 24px;">
              <thead>
                <tr>
                  <th style="width: 40px;">#</th>
                  <th>Item Description</th>
                  <th style="text-align: center; width: 60px;">Qty</th>
                  <th style="text-align: right; width: 100px;">Price</th>
                  <th style="text-align: right; width: 100px;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${itemRows}
              </tbody>
            </table>

            <!-- Summary -->
            <div style="display: flex; justify-content: flex-end;">
              <div style="width: 260px; font-size: 14px;">
                <div style="display: flex; justify-content: space-between; padding: 6px 0; color: #64748b;">
                  <span>Subtotal:</span>
                  <span>₹${Number(order.totalAmount).toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 6px 0; color: #64748b;">
                  <span>Shipping & Handling:</span>
                  <span>₹0.00 (Free)</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 6px 0; color: #64748b;">
                  <span>Estimated Tax:</span>
                  <span>₹0.00</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 12px 0 0; border-top: 2px solid #e2e8f0; font-size: 18px; font-weight: 700; color: #0f172a;">
                  <span>Total Paid:</span>
                  <span style="color: #0284c7;">₹${Number(order.totalAmount).toFixed(2)}</span>
                </div>
              </div>
            </div>

            <!-- Footer -->
            <div style="margin-top: 40px; padding-top: 20px; border-top: 1px dashed #cbd5e1; font-size: 12px; color: #94a3b8; text-align: center;">
              <p style="margin: 0;">Thank you for ordering with ShopScale! For support, contact <strong>support@shopscale.io</strong>.</p>
              <p style="margin: 4px 0 0;">This is an automated computer-generated receipt.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    const buffer = Buffer.from(htmlContent, 'utf-8');
    const fileName = `ShopScale_Invoice_${order.orderId.substring(0, 8)}.html`;

    Logger.info(`[InvoiceGenerator] Successfully compiled invoice: ${invoiceId} (${buffer.length} bytes)`);

    return {
      invoiceId,
      orderId: order.orderId,
      fileName,
      htmlContent,
      buffer,
      generatedAt: new Date().toISOString(),
    };
  }
}
