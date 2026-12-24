import { apiFetchBlob, apiRequest, buildQueryString } from './apiClient.js';

export const invoiceService = {
  getMyInvoices: (params = {}, token) =>
    apiRequest(`/api/invoices/my${buildQueryString(params)}`, { token }),
  getGardenerInvoices: (token) => apiRequest('/api/invoices/gardener', { token }),
  getAdminInvoices: (params = {}, token) =>
    apiRequest(`/api/invoices/admin${buildQueryString(params)}`, { token }),
  getById: (idOrCode, token) =>
    apiRequest(`/api/invoices/${encodeURIComponent(idOrCode)}`, { token }),
  getByOrder: (orderId, token) =>
    apiRequest(`/api/invoices/by-order/${encodeURIComponent(orderId)}`, { token }),
  getByBooking: (bookingId, token) =>
    apiRequest(`/api/invoices/by-booking/${encodeURIComponent(bookingId)}`, { token }),
  downloadPdfBlob: (invoiceId, token) =>
    apiFetchBlob(`/api/invoices/${encodeURIComponent(invoiceId)}/pdf`, { token }),
};
