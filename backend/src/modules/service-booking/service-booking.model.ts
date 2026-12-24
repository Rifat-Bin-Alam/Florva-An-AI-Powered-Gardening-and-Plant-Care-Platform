import mongoose, { Schema } from 'mongoose';
import type {
  IBookingStatusHistoryEntry,
  IServiceBookingDocument,
} from './service-booking.interface.js';

const bookingStatusHistorySchema = new Schema<IBookingStatusHistoryEntry>(
  {
    status: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'in_progress',
        'completed',
        'rejected',
        'cancelled',
      ],
      required: true,
    },
    note: { type: String, trim: true, maxlength: 500, default: '' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedByRole: {
      type: String,
      enum: ['customer', 'gardener', 'admin', 'system'],
      default: 'system',
    },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

/**
 * ServiceBooking Schema — matches existing `servicebookings` collection in `florva`.
 * Keeps booking fulfillment status strictly separate from Stripe payment status.
 */
const serviceBookingSchema = new Schema<IServiceBookingDocument>(
  {
    bookingNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    customer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Booking must belong to a customer'],
    },
    gardener: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Booking must reference the service gardener'],
    },
    service: {
      type: Schema.Types.ObjectId,
      ref: 'GardeningService',
      required: [true, 'Booking must reference a gardening service'],
    },
    serviceName: {
      type: String,
      required: true,
      trim: true,
    },
    servicePrice: {
      type: Number,
      required: true,
      min: 0,
    },
    serviceDuration: {
      type: String,
      trim: true,
      default: '',
    },
    preferredDate: {
      type: Date,
      required: [true, 'Preferred booking date is required'],
    },
    preferredTime: {
      type: String,
      required: [true, 'Preferred booking time is required'],
      trim: true,
      maxlength: [40, 'Preferred time cannot exceed 40 characters'],
    },
    serviceAddress: {
      type: String,
      required: [true, 'Service location address is required'],
      trim: true,
      maxlength: [300, 'Service address cannot exceed 300 characters'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [600, 'Notes cannot exceed 600 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'in_progress',
        'completed',
        'rejected',
        'cancelled',
      ],
      default: 'pending',
    },
    statusNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Status note cannot exceed 500 characters'],
      default: '',
    },
    statusHistory: {
      type: [bookingStatusHistorySchema],
      default: [],
    },
    paymentMethod: {
      type: String,
      default: 'Online Payment (Stripe)',
      trim: true,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending', 'paid', 'failed', 'cancelled', 'refunded'],
      default: 'unpaid',
    },
    stripeSessionId: { type: String, default: '', trim: true },
    stripePaymentIntentId: { type: String, default: '', trim: true },
    paidAt: { type: Date, default: null },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', default: null },
    invoiceCode: { type: String, default: '', trim: true },
    confirmedAt: { type: Date, default: null },
    inProgressAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

serviceBookingSchema.index({ customer: 1, createdAt: -1 });
serviceBookingSchema.index({ gardener: 1, status: 1, preferredDate: 1 });
serviceBookingSchema.index({ stripeSessionId: 1 }, { sparse: true });

export const ServiceBooking = mongoose.model<IServiceBookingDocument>(
  'ServiceBooking',
  serviceBookingSchema
);
