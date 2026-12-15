const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const TOKEN_STORAGE_KEY = 'unievents_jwt_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    const netError = new Error(
      'Unable to connect to the server. Please check your network connection and ensure the backend is running.'
    );
    netError.status = 0;
    throw netError;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fallback =
      response.status === 401
        ? 'Your session is invalid or expired. Please sign in again.'
        : response.status === 403
        ? 'You do not have permission to perform this action.'
        : `Request failed (${response.status}). Please try again.`;
    const error = new Error(data.error || fallback);
    error.status = response.status;
    throw error;
  }

  return data;
}
