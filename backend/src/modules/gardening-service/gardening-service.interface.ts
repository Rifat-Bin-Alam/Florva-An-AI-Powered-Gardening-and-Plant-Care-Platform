import type { Document, Types } from 'mongoose';

export const SERVICE_CATEGORIES = [
  'Plant Care Consultation',
  'Garden Maintenance',
  'Plant Repotting',
  'Lawn Maintenance',
  'Garden Design',
  'Pest Inspection',
  'Plant Disease Consultation',
  'Other',
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export interface IGardeningService {
  name: string;
  description: string;
  category: ServiceCategory;
  price: number;
  estimatedDuration: string;
  image: string;
  isAvailable: boolean;
  gardener: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IGardeningServiceDocument extends IGardeningService, Document {
  _id: Types.ObjectId;
}

export interface ServiceWritePayload {
  name?: string;
  description?: string;
  category?: string;
  price?: string | number;
  estimatedDuration?: string;
  isAvailable?: boolean | string;
}
