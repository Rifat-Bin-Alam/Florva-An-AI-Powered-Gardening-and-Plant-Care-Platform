import { apiRequest } from './apiClient.js';

export const paymentService = {
  getConfig: () => apiRequest('/api/payments/config', { token: '' }),
  createOrderCheckoutSession: (orderId, token) =>
    apiRequest(`/api/payments/orders/${encodeURIComponent(orderId)}/checkout-session`, {
      method: 'POST',
      body: {},
      token,
    }),
  createBookingCheckoutSession: (bookingId, token) =>
    apiRequest(`/api/payments/bookings/${encodeURIComponent(bookingId)}/checkout-session`, {
      method: 'POST',
      body: {},
      token,
    }),
  verifySession: (sessionId, token) =>
    apiRequest('/api/payments/verify-session', {
      method: 'POST',
      body: { sessionId },
      token,
    }),
  cancelSession: (targetType, targetId, token) =>
    apiRequest('/api/payments/cancel-session', {
      method: 'POST',
      body: { targetType, targetId },
      token,
    }),
};
