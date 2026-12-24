import mongoose, { Schema } from 'mongoose';
import type { IPlantDocument } from './plant.interface.js';

/**
 * Plant Schema — matches V2 `plants` collection in `florva`.
 */
const plantSchema = new Schema<IPlantDocument>(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Plant record must belong to a customer'],
    },
    name: {
      type: String,
      required: [true, 'Plant name is required'],
      trim: true,
      maxlength: [100, 'Plant name cannot exceed 100 characters'],
    },
    species: {
      type: String,
      trim: true,
      maxlength: [100, 'Species cannot exceed 100 characters'],
      default: '',
    },
    image: {
      type: String,
      default: '',
    },
    acquiredDate: {
      type: Date,
      default: null,
    },
    locationType: {
      type: String,
      enum: ['indoor', 'outdoor', 'custom'],
      default: 'indoor',
    },
    locationDetail: {
      type: String,
      trim: true,
      maxlength: [100, 'Location description cannot exceed 100 characters'],
      default: '',
    },
    wateringFrequencyDays: {
      type: Number,
      min: [1, 'Watering frequency must be at least 1 day'],
      max: [365, 'Watering frequency cannot exceed 365 days'],
      default: 7,
    },
    lastWateredAt: {
      type: Date,
      default: null,
    },
    nextWateringDate: {
      type: Date,
      default: null,
    },
    sunlight: {
      type: String,
      trim: true,
      maxlength: [100, 'Sunlight requirements cannot exceed 100 characters'],
      default: '',
    },
    soil: {
      type: String,
      trim: true,
      maxlength: [100, 'Soil information cannot exceed 100 characters'],
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1500, 'Notes cannot exceed 1500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

plantSchema.index({ owner: 1, createdAt: -1 });

export const Plant = mongoose.model<IPlantDocument>('Plant', plantSchema);
