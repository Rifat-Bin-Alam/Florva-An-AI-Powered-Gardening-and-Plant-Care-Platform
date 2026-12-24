import mongoose, { Schema } from 'mongoose';
import type { IInvoiceDocument, IInvoiceLineItem } from './invoice.interface.js';

const invoiceLineItemSchema = new Schema<IInvoiceLineItem>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

/**
 * Invoice Schema — persistent immutable-price invoice record for both
 * Product Orders and Gardening Service Bookings.
 */
const invoiceSchema = new Schema<IInvoiceDocument>(
  {
    invoiceCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    targetType: {
      type: String,
      enum: ['order', 'booking'],
      required: true,
    },
    order: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    booking: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceBooking',
      default: null,
    },
    referenceNumber: {
      type: String,
      required: true,
      trim: true,
    },
    customer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    gardener: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    platformName: {
      type: String,
      default: 'Florva — Botanical Plant Care & Gardening Platform',
      trim: true,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    customerSnapshot: {
      name: { type: String, required: true, trim: true },
      email: { type: String, default: '', trim: true },
      phone: { type: String, default: '', trim: true },
      address: { type: String, default: '', trim: true },
    },
    gardenerSnapshot: {
      type: {
        name: { type: String, default: '', trim: true },
        email: { type: String, default: '', trim: true },
        phone: { type: String, default: '', trim: true },
        shopName: { type: String, default: '', trim: true },
        specialty: { type: String, default: '', trim: true },
      },
      default: null,
    },
    items: {
      type: [invoiceLineItemSchema],
      default: [],
    },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0, default: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, required: true, trim: true },
    paymentStatus: { type: String, required: true, trim: true },
    fulfillmentStatus: { type: String, required: true, trim: true },
    stripeSessionId: { type: String, default: '', trim: true },
    stripePaymentIntentId: { type: String, default: '', trim: true },
    paidAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate invoices for the same order or booking
invoiceSchema.index(
  { order: 1 },
  {
    unique: true,
    partialFilterExpression: { order: { $type: 'objectId' } },
  }
);
invoiceSchema.index(
  { booking: 1 },
  {
    unique: true,
    partialFilterExpression: { booking: { $type: 'objectId' } },
  }
);
invoiceSchema.index({ customer: 1, issuedAt: -1 });
invoiceSchema.index({ gardener: 1, issuedAt: -1 });

export const Invoice = mongoose.model<IInvoiceDocument>(
  'Invoice',
  invoiceSchema
);
