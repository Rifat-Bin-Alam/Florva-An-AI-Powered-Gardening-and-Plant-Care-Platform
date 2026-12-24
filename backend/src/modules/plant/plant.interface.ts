import type { Document, Types } from 'mongoose';

export type PlantLocationType = 'indoor' | 'outdoor' | 'custom';

export interface IPlant {
  owner: Types.ObjectId;
  name: string;
  species: string;
  image: string;
  acquiredDate: Date | null;
  locationType: PlantLocationType;
  locationDetail: string;
  wateringFrequencyDays: number;
  lastWateredAt: Date | null;
  nextWateringDate: Date | null;
  sunlight: string;
  soil: string;
  notes: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IPlantDocument extends IPlant, Document {
  _id: Types.ObjectId;
}

export interface PlantWritePayload {
  name?: string;
  species?: string;
  acquiredDate?: string;
  locationType?: string;
  locationDetail?: string;
  wateringFrequencyDays?: number | string;
  lastWateredAt?: string;
  sunlight?: string;
  soil?: string;
  notes?: string;
}
