import type { Document, Types } from 'mongoose';

export type UserRole = 'customer' | 'gardener' | 'admin';
export type GardenerStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface IUserAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface IShopInfo {
  shopName: string;
  shopDescription: string;
  shopAddress: string;
  city: string;
  shopPhone: string;
  shopLogo: string;
}

export interface IVerificationInfo {
  documentPath: string;
  documentOriginalName: string;
  supportingNotes: string;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  reviewedBy: Types.ObjectId | null;
  reviewNotes: string;
}

export interface IUser {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  phone: string;
  address: IUserAddress;
  specialty: string;
  avatarUrl: string;
  isActive: boolean;
  gardenerStatus: GardenerStatus;
  shopInfo: IShopInfo;
  verification: IVerificationInfo;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IUserDocument extends IUser, Document {
  _id: Types.ObjectId;
  matchPassword(enteredPassword: string): Promise<boolean>;
  generateAuthToken(): string;
}

export interface SafeUserResponse {
  id: Types.ObjectId;
  _id: Types.ObjectId;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  address: Partial<IUserAddress>;
  specialty: string;
  avatarUrl: string;
  isActive: boolean;
  gardenerStatus: GardenerStatus;
  shopInfo: Partial<IShopInfo>;
  createdAt?: Date;
}
