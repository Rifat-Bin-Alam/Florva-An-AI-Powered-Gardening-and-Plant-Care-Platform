import mongoose, { Schema } from 'mongoose';
import type { IOrderDocument, IOrderItem } from './order.interface.js';

const SUPPORTED_PAYMENT_METHODS = [
  'Cash on Delivery',
  'Online Payment (Stripe)',
] as const;

const orderItemSchema = new Schema<IOrderItem>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    gardener: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    image: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Order item quantity must be at least 1'],
    },
  },
  { _id: false }
);

/**
 * Order Schema — matches existing `orders` collection in `florva`.
 * Only Cash on Delivery and Online Payment (Stripe) are allowed for new or modified orders.
 * Existing historical order records remain readable without altering their original paymentMethod.
 */
const orderSchema = new Schema<IOrderDocument>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    customer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Order must belong to a customer'],
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr: IOrderItem[]) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    shippingFee: {
      type: Number,
      required: true,
      min: 0,
      default: 80,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    shippingAddress: {
      fullName: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      street: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      postalCode: { type: String, trim: true, default: '' },
    },
    paymentMethod: {
      type: String,
      default: 'Cash on Delivery',
      validate: {
        validator: function (this: IOrderDocument, value: string) {
          // Enforce strictly on new orders or when paymentMethod is being changed
          if (!this.isNew && !this.isModified('paymentMethod')) {
            return true;
          }
          return (SUPPORTED_PAYMENT_METHODS as readonly string[]).includes(
            value
          );
        },
        message:
          'Unsupported payment method. Please select Cash on Delivery or Online Payment (Stripe).',
      },
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending', 'paid', 'failed', 'cancelled', 'refunded'],
      default: 'unpaid',
    },
    orderStatus: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'completed',
        'delivered',
        'cancelled',
        'refunded',
      ],
      default: 'pending',
    },
    stripeSessionId: { type: String, default: '', trim: true },
    stripePaymentIntentId: { type: String, default: '', trim: true },
    paidAt: { type: Date, default: null },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', default: null },
    invoiceCode: { type: String, default: '', trim: true },
    confirmedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    stockDeducted: { type: Boolean, default: false },
    stockRestored: { type: Boolean, default: false },
    stockRestoredAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, trim: true, default: '' },
    cancellationCustomReason: { type: String, trim: true, default: '' },
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    cancelledByRole: {
      type: String,
      enum: ['customer', 'gardener', 'admin', 'system', ''],
      default: '',
    },
    refundedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ stripeSessionId: 1 }, { sparse: true });

export const Order = mongoose.model<IOrderDocument>('Order', orderSchema);
