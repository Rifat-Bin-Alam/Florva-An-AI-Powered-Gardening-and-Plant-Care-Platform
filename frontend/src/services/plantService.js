import { apiRequest, buildQueryString } from './apiClient.js';

export const plantService = {
  getMyPlants: (params = {}, token) =>
    apiRequest(`/api/plants${buildQueryString(params)}`, { token }),
  getPlantById: (id, token) =>
    apiRequest(`/api/plants/${encodeURIComponent(id)}`, { token }),
  createPlant: (formData, token) =>
    apiRequest('/api/plants', {
      method: 'POST',
      body: formData,
      isFormData: true,
      token,
    }),
  updatePlant: (id, formData, token) =>
    apiRequest(`/api/plants/${id}`, {
      method: 'PUT',
      body: formData,
      isFormData: true,
      token,
    }),
  markWatered: (id, wateredAt, token) =>
    apiRequest(`/api/plants/${id}/water`, {
      method: 'PATCH',
      body: wateredAt ? { wateredAt } : {},
      token,
    }),
  deletePlant: (id, token) =>
    apiRequest(`/api/plants/${id}`, { method: 'DELETE', token }),
};
