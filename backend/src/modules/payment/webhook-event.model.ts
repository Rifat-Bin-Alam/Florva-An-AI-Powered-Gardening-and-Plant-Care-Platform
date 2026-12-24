import mongoose, { Schema, type Document } from 'mongoose';

export interface IStripeWebhookEvent extends Document {
  eventId: string;
  eventType: string;
  targetType: string;
  targetId: string;
  processedAt: Date;
}

/**
 * Tracks processed Stripe webhook event IDs so duplicate deliveries
 * are safely ignored and can never double-update orders, bookings, or invoices.
 */
const stripeWebhookEventSchema = new Schema<IStripeWebhookEvent>({
  eventId: { type: String, required: true, unique: true, trim: true },
  eventType: { type: String, required: true, trim: true },
  targetType: { type: String, default: '', trim: true },
  targetId: { type: String, default: '', trim: true },
  processedAt: { type: Date, default: Date.now },
});

export const StripeWebhookEvent = mongoose.model<IStripeWebhookEvent>(
  'StripeWebhookEvent',
  stripeWebhookEventSchema
);
