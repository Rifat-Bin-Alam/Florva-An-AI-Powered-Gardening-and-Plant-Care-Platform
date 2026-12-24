import type { Document, Types } from 'mongoose';

export type PaymentMethod = 'Cash on Delivery' | 'bKash' | 'Nagad' | 'Card';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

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
  confirmedAt: Date | null;
  completedAt: Date | null;
  deliveredAt: Date | null;
  stockDeducted: boolean;
  stockRestored: boolean;
  stockRestoredAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string;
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
  simulatePaymentFailure?: boolean;
}
