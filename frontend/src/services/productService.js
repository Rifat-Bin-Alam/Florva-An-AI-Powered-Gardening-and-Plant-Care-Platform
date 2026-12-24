import { apiRequest, buildQueryString } from './apiClient.js';

export const productService = {
  getCatalog: (params = {}) =>
    apiRequest(`/api/products/catalog${buildQueryString(params)}`, {
      token: '',
    }),
  getCatalogById: (id) =>
    apiRequest(`/api/products/catalog/${encodeURIComponent(id)}`, {
      token: '',
    }),
  getGardenerProducts: (params = {}, token) =>
    apiRequest(`/api/products${buildQueryString(params)}`, { token }),
  createProduct: (formData, token) =>
    apiRequest('/api/products', {
      method: 'POST',
      body: formData,
      isFormData: true,
      token,
    }),
  updateProduct: (id, formData, token) =>
    apiRequest(`/api/products/${id}`, {
      method: 'PUT',
      body: formData,
      isFormData: true,
      token,
    }),
  deleteProduct: (id, token) =>
    apiRequest(`/api/products/${id}`, { method: 'DELETE', token }),
  updateProductStatus: (id, status, token) =>
    apiRequest(`/api/products/${id}/status`, {
      method: 'PATCH',
      body: { status },
      token,
    }),
};
