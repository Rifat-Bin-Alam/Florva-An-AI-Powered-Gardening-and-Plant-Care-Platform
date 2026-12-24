import { apiRequest, buildQueryString } from './apiClient.js';

export const bookingService = {
  createBooking: (payload, token) =>
    apiRequest('/api/bookings', { method: 'POST', body: payload, token }),
  getMyBookings: (token) => apiRequest('/api/bookings/my', { token }),
  getBookingById: (bookingId, token) =>
    apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}`, { token }),
  getGardenerBookings: (params = {}, token) =>
    apiRequest(`/api/bookings/gardener${buildQueryString(params)}`, { token }),
  getAllBookings: (params = {}, token) =>
    apiRequest(`/api/bookings${buildQueryString(params)}`, { token }),
  cancelBooking: (bookingId, reason, token) =>
    apiRequest(`/api/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
      body: reason ? { reason } : {},
      token,
    }),
  updateBookingStatus: (bookingId, payload, token) =>
    apiRequest(`/api/bookings/${bookingId}/status`, {
      method: 'PATCH',
      body: payload,
      token,
    }),
  addStatusNote: (bookingId, note, token) =>
    apiRequest(`/api/bookings/${bookingId}/note`, {
      method: 'PATCH',
      body: { note },
      token,
    }),
};
