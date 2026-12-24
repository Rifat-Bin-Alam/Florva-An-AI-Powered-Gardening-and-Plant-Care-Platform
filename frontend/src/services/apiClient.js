/**
 * Shared HTTP client for all Florva V3 backend API calls.
 * Automatically attaches the Bearer JWT token from localStorage when present.
 */
const TOKEN_STORAGE_KEY = 'florva_token';

const getStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

export async function apiRequest(endpoint, options = {}) {
  const {
    method = 'GET',
    body,
    token,
    headers = {},
    isFormData = false,
  } = options;

  const authToken = token !== undefined ? token : getStoredToken();
  const requestHeaders = { ...headers };

  if (authToken) {
    requestHeaders.Authorization = `Bearer ${authToken}`;
  }

  let preparedBody = body;
  if (body !== undefined && !isFormData && !(body instanceof FormData)) {
    requestHeaders['Content-Type'] =
      requestHeaders['Content-Type'] || 'application/json';
    preparedBody = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const response = await fetch(endpoint, {
    method,
    headers: requestHeaders,
    body: preparedBody,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  return {
    ok: response.ok,
    status: response.status,
    data,
    response,
  };
}

export async function apiFetchBlob(endpoint, options = {}) {
  const authToken =
    options.token !== undefined ? options.token : getStoredToken();
  const headers = { ...(options.headers || {}) };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(endpoint, {
    method: options.method || 'GET',
    headers,
  });

  if (!response.ok) {
    let message = 'Failed to fetch document.';
    try {
      const errData = await response.json();
      if (errData?.error) message = errData.error;
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(message);
  }

  return response.blob();
}

export function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}
