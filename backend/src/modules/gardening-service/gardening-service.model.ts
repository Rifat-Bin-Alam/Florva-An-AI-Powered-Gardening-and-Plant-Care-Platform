import mongoose, { Schema } from 'mongoose';
import {
  SERVICE_CATEGORIES,
  type IGardeningServiceDocument,
} from './gardening-service.interface.js';

/**
 * GardeningService Schema — matches V2 `gardeningservices` collection in `florva`.
 */
const gardeningServiceSchema = new Schema<IGardeningServiceDocument>(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      maxlength: [100, 'Service name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Service description is required'],
      trim: true,
      maxlength: [1500, 'Service description cannot exceed 1500 characters'],
    },
    category: {
      type: String,
      required: [true, 'Service category is required'],
      enum: {
        values: [...SERVICE_CATEGORIES],
        message: '{VALUE} is not a valid gardening service category',
      },
    },
    price: {
      type: Number,
      required: [true, 'Service price is required'],
      min: [0, 'Service price cannot be negative'],
    },
    estimatedDuration: {
      type: String,
      required: [true, 'Estimated duration is required'],
      trim: true,
      maxlength: [60, 'Estimated duration cannot exceed 60 characters'],
    },
    image: {
      type: String,
      default: '',
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    gardener: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Service must belong to a gardener'],
    },
  },
  {
    timestamps: true,
  }
);

gardeningServiceSchema.index({ gardener: 1, createdAt: -1 });
gardeningServiceSchema.index({ isAvailable: 1, category: 1 });

export const GardeningService = mongoose.model<IGardeningServiceDocument>(
  'GardeningService',
  gardeningServiceSchema
);
