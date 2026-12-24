import mongoose, { Schema } from 'mongoose';
import {
  PRODUCT_CATEGORIES,
  type IProductDocument,
} from './product.interface.js';

/**
 * Product Schema — matches V2 `products` collection in `florva`.
 */
const productSchema = new Schema<IProductDocument>(
  {
    name: {
      type: String,
      required: [true, 'Please provide a product name'],
      trim: true,
      maxlength: [100, 'Product name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Please provide a product description'],
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Please select a product category'],
      enum: {
        values: [...PRODUCT_CATEGORIES],
        message: '{VALUE} is not a supported category',
      },
      default: 'Indoor Plants',
    },
    price: {
      type: Number,
      required: [true, 'Please specify the price in BDT'],
      min: [0, 'Price cannot be negative'],
    },
    stock: {
      type: Number,
      required: [true, 'Please specify the available stock quantity'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    image: {
      type: String,
      required: [true, 'Please provide a product image'],
    },
    status: {
      type: String,
      enum: {
        values: ['in_stock', 'out_of_stock', 'discontinued'],
        message: '{VALUE} is not a valid status',
      },
      default: 'in_stock',
    },
    inStock: {
      type: Boolean,
      default: true,
    },
    gardener: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Product must belong to a gardener owner'],
    },
  },
  {
    timestamps: true,
  }
);

// Keep the derived inStock boolean synchronized with stock and status
productSchema.pre('save', function (next) {
  if (
    this.stock <= 0 ||
    this.status === 'out_of_stock' ||
    this.status === 'discontinued'
  ) {
    this.inStock = false;
  } else {
    this.inStock = true;
  }
  next();
});

export const Product = mongoose.model<IProductDocument>(
  'Product',
  productSchema
);
