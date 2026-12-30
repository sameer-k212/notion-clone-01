const TOKEN_KEY = 'noted_token_fallback';

const API_URL = import.meta.env.VITE_API_URL || '';

export function setFallbackToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = { ...(options.headers || {}) };

  const isFormData = options.body instanceof FormData;

  if (!isFormData && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers,
    credentials: 'include',
    body: isFormData
      ? options.body
      : options.body && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;

    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
    } catch {}

    const err = new Error(errMsg);
    err.status = res.status;
    throw err;
  }

  if (res.status === 204) return null;

  return res.json();
}

export async function uploadImageToMongo(file) {
  const form = new FormData();
  form.append('image', file);

  const data = await apiRequest('/images', {
    method: 'POST',
    body: form,
  });

  return data.image;
}
