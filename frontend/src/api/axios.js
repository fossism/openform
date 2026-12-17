import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('openform_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem('openform_user');
    return null;
  }
}

API.interceptors.request.use((req) => {
  const user = getStoredUser();
  if (user && user.token) {
    req.headers.Authorization = `Bearer ${user.token}`;
  }
  return req;
});

export function getFormShareUrl(formId) {
  const basePath = `${window.location.origin}${window.location.pathname}`;
  return `${basePath}#/form/${formId}`;
}

export default API;
