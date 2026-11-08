import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';
let csrfRequest: Promise<string> | null = null;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

apiClient.interceptors.request.use(async (config) => {
  if (['post', 'put', 'patch', 'delete'].includes((config.method || '').toLowerCase())) {
    csrfRequest ??= axios.get(`${API_BASE_URL}/auth/csrf`, { withCredentials: true })
      .then((response) => {
        const token: string = response.data.data;
        return token;
      })
      .finally(() => { csrfRequest = null; });
    config.headers['X-XSRF-TOKEN'] = await csrfRequest;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register' && window.location.pathname !== '/') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const initializeCsrf = async (): Promise<void> => {
  csrfRequest ??= axios.get(`${API_BASE_URL}/auth/csrf`, { withCredentials: true })
    .then((response) => {
      const token: string = response.data.data;
      return token;
    })
    .finally(() => { csrfRequest = null; });
  await csrfRequest;
};
