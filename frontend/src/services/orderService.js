import { apiRequest, buildQueryString } from './apiClient.js';

export const orderService = {
  createOrder: (payload, token) =>
    apiRequest('/api/orders', { method: 'POST', body: payload, token }),
  getMyOrders: (token) => apiRequest('/api/orders/my', { token }),
  getAllOrders: (params = {}, token) =>
    apiRequest(`/api/orders${buildQueryString(params)}`, { token }),
  cancelOrder: (orderId, reason, token) =>
    apiRequest(`/api/orders/${orderId}/cancel`, {
      method: 'PATCH',
      body: reason ? { reason } : {},
      token,
    }),
  refundOrder: (orderId, token) =>
    apiRequest(`/api/orders/${orderId}/refund`, {
      method: 'PATCH',
      body: {},
      token,
    }),
  updateOrderStatus: (orderId, status, token) =>
    apiRequest(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      body: { status },
      token,
    }),
};
