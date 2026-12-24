import { apiRequest, buildQueryString } from './apiClient.js';

export const orderService = {
  createOrder: (payload, token) =>
    apiRequest('/api/orders', { method: 'POST', body: payload, token }),
  getMyOrders: (token) => apiRequest('/api/orders/my', { token }),
  getOrderById: (orderId, token) =>
    apiRequest(`/api/orders/${encodeURIComponent(orderId)}`, { token }),
  getAllOrders: (params = {}, token) =>
    apiRequest(`/api/orders${buildQueryString(params)}`, { token }),
  cancelOrder: (orderId, reasonOrPayload, token) => {
    const body =
      typeof reasonOrPayload === 'object' && reasonOrPayload !== null
        ? {
            reason: reasonOrPayload.reason,
            customReason: reasonOrPayload.customReason || '',
          }
        : reasonOrPayload
          ? { reason: reasonOrPayload }
          : {};
    return apiRequest(`/api/orders/${orderId}/cancel`, {
      method: 'PATCH',
      body,
      token,
    });
  },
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
