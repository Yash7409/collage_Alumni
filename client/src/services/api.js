/**
 * CampusConnect — Client API Service
 */

const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('cc_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('cc_token', token);
  } else {
    localStorage.removeItem('cc_token');
  }
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem('cc_user') || 'null');
  } catch {
    return null;
  }
}

export function setUser(user) {
  if (user) {
    localStorage.setItem('cc_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('cc_user');
  }
}

export async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    setToken(null);
    setUser(null);
    // Let caller redirect or show auth modal
    throw new Error(data.error || 'Session expired. Please log in again.');
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }

  return data;
}

export async function uploadFile(endpoint, formData) {
  const token = getToken();
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers,
    body: formData
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Upload failed with status ${res.status}`);
  }
  return data;
}
