import type { IUserAddress } from '../user/user.interface.js';

export interface RegisterPayload {
  name?: string;
  email?: string;
  password?: string;
  phone?: string;
  address?: string | Partial<IUserAddress>;
  role?: string;
}

export interface GardenerApplyPayload {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  shopName?: string;
  shopDescription?: string;
  shopAddress?: string;
  city?: string;
  shopPhone?: string;
  supportingNotes?: string;
}

export interface LoginPayload {
  email?: string;
  password?: string;
}

export interface UpdateProfilePayload {
  name?: string;
  phone?: string;
  address?: string | Partial<IUserAddress>;
  specialty?: string;
}
