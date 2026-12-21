import { store, logoutUser } from './state.js';

export async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (store.token) {
    headers.Authorization = `Bearer ${store.token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && store.token) {
    logoutUser();
    throw new Error(data.error || 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.');
  }

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  return data;
}
