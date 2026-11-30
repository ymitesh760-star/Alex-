export const API_ORIGIN =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:8080'
    : 'https://alex-hsp2.onrender.com';

export const API_BASE_URL = `${API_ORIGIN}/api/v1`;
