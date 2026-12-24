import { apiRequest, buildQueryString } from './apiClient.js';

export const dashboardService = {
  getCustomerDashboard: (token) =>
    apiRequest('/api/dashboard/customer', { token }),
  getCustomerAnalytics: (token) =>
    apiRequest('/api/dashboard/customer/analytics', { token }),
  getGardenerDashboard: (token) =>
    apiRequest('/api/dashboard/gardener', { token }),
  getGardenerAnalytics: (period, token) =>
    apiRequest(
      `/api/dashboard/gardener/analytics${buildQueryString({ period })}`,
      { token }
    ),
  getAdminDashboard: (token) => apiRequest('/api/dashboard/admin', { token }),
  getAdminAnalytics: (params = {}, token) =>
    apiRequest(`/api/dashboard/admin/analytics${buildQueryString(params)}`, {
      token,
    }),
};
