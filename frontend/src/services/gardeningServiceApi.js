import { apiRequest, buildQueryString } from './apiClient.js';

export const gardeningServiceApi = {
  getCatalog: (params = {}) =>
    apiRequest(`/api/services/catalog${buildQueryString(params)}`, {
      token: '',
    }),
  getCatalogById: (id) =>
    apiRequest(`/api/services/catalog/${encodeURIComponent(id)}`, {
      token: '',
    }),
  getGardenerServices: (params = {}, token) =>
    apiRequest(`/api/services${buildQueryString(params)}`, { token }),
  createService: (formData, token) =>
    apiRequest('/api/services', {
      method: 'POST',
      body: formData,
      isFormData: true,
      token,
    }),
  updateService: (id, formData, token) =>
    apiRequest(`/api/services/${id}`, {
      method: 'PUT',
      body: formData,
      isFormData: true,
      token,
    }),
  updateAvailability: (id, isAvailable, token) =>
    apiRequest(`/api/services/${id}/availability`, {
      method: 'PATCH',
      body: { isAvailable },
      token,
    }),
  deleteService: (id, token) =>
    apiRequest(`/api/services/${id}`, { method: 'DELETE', token }),
};
