export type PaymentTargetType = 'order' | 'booking';

export interface CheckoutSessionResult {
  sessionId: string;
  checkoutUrl: string;
  targetType: PaymentTargetType;
  targetId: string;
  referenceNumber: string;
}

export interface VerifyPaymentResult {
  verified: boolean;
  failed?: boolean;
  failureReason?: string;
  targetType: PaymentTargetType;
  targetId: string;
  referenceNumber: string;
  paymentStatus: string;
  orderStatus?: string;
  invoiceId: string;
  invoiceCode: string;
}
