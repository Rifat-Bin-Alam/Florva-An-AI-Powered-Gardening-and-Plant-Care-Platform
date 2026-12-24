import type { Document, Types } from 'mongoose';

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'completed'
  | 'cancelled';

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
  confirmedAt: Date | null;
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
