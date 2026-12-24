import { apiFetchBlob, apiRequest, buildQueryString } from './apiClient.js';

export const adminService = {
  getGardenerApplications: (params = {}, token) =>
    apiRequest(`/api/admin/gardener-applications${buildQueryString(params)}`, {
      token,
    }),
  fetchApplicationDocumentBlob: (applicationId, token) =>
    apiFetchBlob(`/api/admin/gardener-applications/${applicationId}/document`, {
      token,
    }),
  reviewGardenerApplication: (applicationId, payload, token) =>
    apiRequest(`/api/admin/gardener-applications/${applicationId}/review`, {
      method: 'PATCH',
      body: payload,
      token,
    }),
};
