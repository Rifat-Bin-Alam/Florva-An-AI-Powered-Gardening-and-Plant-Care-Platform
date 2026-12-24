import type { IUserDocument, SafeUserResponse } from './user.interface.js';

/**
 * Strip sensitive fields (password, private PDF document path) before returning a user to clients.
 */
export const formatUserResponse = (user: IUserDocument): SafeUserResponse => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone || '',
  address: user.address || {},
  specialty: user.specialty || '',
  avatarUrl: user.avatarUrl || '',
  isActive: user.isActive,
  gardenerStatus: user.gardenerStatus || 'none',
  shopInfo: user.shopInfo || {},
  createdAt: user.createdAt,
});

export const UserService = {
  formatUserResponse,
};
