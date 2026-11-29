import { IPaymentGateway } from './paymentGateway.interface';
import { MockPaymentGatewayAdapter } from './mockGateway.adapter';
import { StripePaymentGatewayAdapter } from './stripeGateway.adapter';
import { RazorpayPaymentGatewayAdapter } from './razorpayGateway.adapter';
import { PaymentProvider } from '@prisma/client';

export class PaymentGatewayFactory {
  private static mockInstance = new MockPaymentGatewayAdapter();
  private static stripeInstance = new StripePaymentGatewayAdapter();
  private static razorpayInstance = new RazorpayPaymentGatewayAdapter();

  public static getGateway(provider: PaymentProvider | string = PaymentProvider.MOCK_GATEWAY): IPaymentGateway {
    const normalized = provider.toString().toUpperCase();

    switch (normalized) {
      case 'STRIPE':
        return this.stripeInstance;
      case 'RAZORPAY':
        return this.razorpayInstance;
      case 'MOCK_GATEWAY':
      default:
        return this.mockInstance;
    }
  }
}
