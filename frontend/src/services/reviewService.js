import { apiRequest, buildQueryString } from './apiClient.js';

export const reviewService = {
  getProductReviews: (productId) =>
    apiRequest(`/api/reviews/product/${encodeURIComponent(productId)}`, {
      token: '',
    }),
  getEligibility: (productId, token) =>
    apiRequest(`/api/reviews/eligibility/${encodeURIComponent(productId)}`, {
      token,
    }),
  getMyReviews: (token) => apiRequest('/api/reviews/my', { token }),
  createReview: (payload, token) =>
    apiRequest('/api/reviews', { method: 'POST', body: payload, token }),
  updateReview: (reviewId, payload, token) =>
    apiRequest(`/api/reviews/${reviewId}`, {
      method: 'PUT',
      body: payload,
      token,
    }),
  deleteReview: (reviewId, token) =>
    apiRequest(`/api/reviews/${reviewId}`, { method: 'DELETE', token }),
  getManageReviews: (params = {}, token) =>
    apiRequest(`/api/reviews/manage${buildQueryString(params)}`, { token }),
  replyToReview: (reviewId, comment, token) =>
    apiRequest(`/api/reviews/${reviewId}/reply`, {
      method: 'POST',
      body: { comment },
      token,
    }),
  moderateReview: (reviewId, payload, token) =>
    apiRequest(`/api/reviews/${reviewId}/moderate`, {
      method: 'PATCH',
      body: payload,
      token,
    }),
};
