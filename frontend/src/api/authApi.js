const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' && window.location.port === '4000'
    ? '/api/auth'
    : 'http://localhost:4000/api/auth');

export const STORAGE_TOKEN_KEY = 'curate_jwt_token';
export const STORAGE_USER_KEY = 'curate_current_user';

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem(STORAGE_TOKEN_KEY);
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data.message || 'Request failed. Please try again.');
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function toRelativeRoute(fullUrl) {
  if (!fullUrl) return '';
  try {
    const parsed = new URL(fullUrl, window.location.origin);
    const cleanedPath = parsed.pathname.replace(/\.html$/i, '');
    return `${cleanedPath}${parsed.search}`;
  } catch {
    return fullUrl;
  }
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const NEPALI_PHONE_RE = /^9[678]\d{8}$/;

export function evaluatePassword(pw = '') {
  const checks = {
    length: pw.length >= 8,
    letter: /[A-Za-z]/.test(pw),
    digit: /\d/.test(pw)
  };
  const score = Number(checks.length) + Number(checks.letter) + Number(checks.digit);
  return { ...checks, score, isValid: score === 3 };
}
