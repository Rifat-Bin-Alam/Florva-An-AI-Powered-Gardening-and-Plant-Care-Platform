import type { Document, Types } from 'mongoose';

export type InvoiceTargetType = 'order' | 'booking';

export interface IInvoiceCustomerSnapshot {
  name: string;
  email: string;
  phone: string;
  address: string;
}

export interface IInvoiceGardenerSnapshot {
  name: string;
  email: string;
  phone: string;
  shopName: string;
  specialty: string;
}

export interface IInvoiceLineItem {
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface IInvoice {
  invoiceCode: string;
  targetType: InvoiceTargetType;
  order: Types.ObjectId | null;
  booking: Types.ObjectId | null;
  referenceNumber: string;
  customer: Types.ObjectId;
  gardener: Types.ObjectId | null;
  platformName: string;
  issuedAt: Date;
  customerSnapshot: IInvoiceCustomerSnapshot;
  gardenerSnapshot: IInvoiceGardenerSnapshot | null;
  items: IInvoiceLineItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  stripeSessionId: string;
  stripePaymentIntentId: string;
  paidAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IInvoiceDocument extends IInvoice, Document {
  _id: Types.ObjectId;
}
