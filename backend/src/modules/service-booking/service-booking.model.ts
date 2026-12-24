import mongoose, { Schema } from 'mongoose';
import type { IServiceBookingDocument } from './service-booking.interface.js';

/**
 * ServiceBooking Schema — matches V2 `servicebookings` collection in `florva`.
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
      enum: ['pending', 'confirmed', 'rejected', 'completed', 'cancelled'],
      default: 'pending',
    },
    statusNote: {
      type: String,
      trim: true,
      maxlength: [300, 'Status note cannot exceed 300 characters'],
      default: '',
    },
    confirmedAt: { type: Date, default: null },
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

export const ServiceBooking = mongoose.model<IServiceBookingDocument>(
  'ServiceBooking',
  serviceBookingSchema
);
