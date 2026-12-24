import { apiRequest } from './apiClient.js';

export const authService = {
  getMe: (token) => apiRequest('/api/auth/me', { token }),
  login: (email, password) =>
    apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      token: '',
    }),
  register: (userData) =>
    apiRequest('/api/auth/register', {
      method: 'POST',
      body: userData,
      token: '',
    }),
  applyAsGardener: (formData) =>
    apiRequest('/api/auth/gardener-apply', {
      method: 'POST',
      body: formData,
      isFormData: true,
      token: '',
    }),
  updateProfile: (payload, token) =>
    apiRequest('/api/auth/profile', {
      method: 'PUT',
      body: payload,
      token,
    }),
};
