import mongoose, { Schema } from 'mongoose';
import type { IReviewDocument } from './review.interface.js';

/**
 * Review Schema — matches V2 `reviews` collection in `florva`.
 * Compound unique index prevents duplicate reviews per (customer, order, product).
 */
const reviewSchema = new Schema<IReviewDocument>(
  {
    customer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Review must belong to a customer'],
    },
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Review must reference a product'],
    },
    order: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Review must reference a delivered order'],
    },
    rating: {
      type: Number,
      required: [true, 'Please provide a star rating between 1 and 5'],
      min: [1, 'Rating must be at least 1 star'],
      max: [5, 'Rating cannot exceed 5 stars'],
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be a whole number from 1 to 5',
      },
    },
    title: {
      type: String,
      trim: true,
      maxlength: [100, 'Review title cannot exceed 100 characters'],
      default: '',
    },
    comment: {
      type: String,
      required: [true, 'Please provide a written review'],
      trim: true,
      minlength: [3, 'Written review must be at least 3 characters long'],
      maxlength: [1000, 'Written review cannot exceed 1000 characters'],
    },
    gardenerReply: {
      gardener: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      comment: {
        type: String,
        trim: true,
        maxlength: [1000, 'Reply cannot exceed 1000 characters'],
        default: '',
      },
      repliedAt: {
        type: Date,
        default: null,
      },
    },
    isHidden: {
      type: Boolean,
      default: false,
    },
    moderationLogs: [
      {
        action: {
          type: String,
          enum: ['hide', 'restore', 'remove_reply'],
          required: true,
        },
        reason: {
          type: String,
          trim: true,
          maxlength: 300,
          default: '',
        },
        moderatedBy: {
          type: Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        moderatedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
  }
);

reviewSchema.index({ customer: 1, order: 1, product: 1 }, { unique: true });
reviewSchema.index({ product: 1, createdAt: -1 });

export const Review = mongoose.model<IReviewDocument>('Review', reviewSchema);
