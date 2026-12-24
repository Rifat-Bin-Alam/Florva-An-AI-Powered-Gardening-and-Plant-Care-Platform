import type { Document, Types } from 'mongoose';

export type PaymentMethod = 'Cash on Delivery' | 'Online Payment (Stripe)';

export type PaymentStatus =
  | 'unpaid'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export const CUSTOMER_CANCELLATION_REASONS = [
  'Ordered by mistake',
  'Changed my mind',
  'Found a better alternative',
  'Delivery takes too long',
  'Product/order no longer needed',
  'Other',
] as const;

export type CustomerCancellationReason =
  (typeof CUSTOMER_CANCELLATION_REASONS)[number];

export type CancelledByRole = 'customer' | 'gardener' | 'admin' | 'system' | '';

export interface IOrderItem {
  product: Types.ObjectId;
  gardener: Types.ObjectId;
  name: string;
  image: string;
  category: string;
  price: number;
  quantity: number;
}

export interface IShippingAddress {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  postalCode?: string;
}

export interface IOrder {
  orderNumber: string;
  customer: Types.ObjectId;
  items: IOrderItem[];
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  shippingAddress: IShippingAddress;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  stripeSessionId: string;
  stripePaymentIntentId: string;
  paidAt: Date | null;
  invoiceId: Types.ObjectId | null;
  invoiceCode: string;
  confirmedAt: Date | null;
  completedAt: Date | null;
  deliveredAt: Date | null;
  stockDeducted: boolean;
  stockRestored: boolean;
  stockRestoredAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string;
  cancellationCustomReason: string;
  cancelledBy: Types.ObjectId | null;
  cancelledByRole: CancelledByRole;
  refundedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IOrderDocument extends IOrder, Document {
  _id: Types.ObjectId;
}

export interface CreateOrderItemInput {
  productId?: string;
  product?: string;
  quantity?: number | string;
}

export interface CreateOrderPayload {
  items?: CreateOrderItemInput[];
  shippingAddress?: Partial<IShippingAddress>;
  paymentMethod?: string;
}

export interface CancelOrderPayload {
  reason?: string;
  customReason?: string;
}
