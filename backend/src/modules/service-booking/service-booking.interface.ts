import type { Document, Types } from 'mongoose';

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type BookingPaymentStatus =
  | 'unpaid'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export interface IBookingStatusHistoryEntry {
  status: BookingStatus;
  note: string;
  updatedBy: Types.ObjectId | null;
  updatedByRole: 'customer' | 'gardener' | 'admin' | 'system';
  updatedAt: Date;
}

export interface IServiceBooking {
  bookingNumber: string;
  customer: Types.ObjectId;
  gardener: Types.ObjectId;
  service: Types.ObjectId;
  serviceName: string;
  servicePrice: number;
  serviceDuration: string;
  preferredDate: Date;
  preferredTime: string;
  serviceAddress: string;
  notes: string;
  status: BookingStatus;
  statusNote: string;
  statusHistory: IBookingStatusHistoryEntry[];
  paymentMethod: string;
  paymentStatus: BookingPaymentStatus;
  stripeSessionId: string;
  stripePaymentIntentId: string;
  paidAt: Date | null;
  invoiceId: Types.ObjectId | null;
  invoiceCode: string;
  confirmedAt: Date | null;
  inProgressAt: Date | null;
  rejectedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IServiceBookingDocument extends IServiceBooking, Document {
  _id: Types.ObjectId;
}

export interface CreateBookingPayload {
  serviceId?: string;
  preferredDate?: string;
  preferredTime?: string;
  serviceAddress?: string;
  notes?: string;
}
