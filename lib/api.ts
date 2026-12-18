import axios, { AxiosError, type AxiosRequestConfig } from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  // The API sets the session in httpOnly cookies. Send them on every request.
  withCredentials: true,
});

// Endpoints that must never trigger the refresh/retry flow
const AUTH_URLS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

let refreshPromise: Promise<boolean> | null = null;

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  // Older builds kept tokens in localStorage. Remove them so no script can read them.
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
}

async function refreshAccessToken(): Promise<boolean> {
  // Single-flight: concurrent 401s share one refresh call
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        // The refresh token is an httpOnly cookie; the API rotates it and sets a new access cookie.
        const { data } = await axios.post(
          '/auth/refresh',
          {},
          {
            baseURL: API_BASE_URL,
            withCredentials: true,
            headers: { 'Content-Type': 'application/json' },
          },
        );
        return !!data?.success;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalConfig = error.config as (AxiosRequestConfig & { _retried?: boolean }) | undefined;
    const url = originalConfig?.url ?? '';

    // Don't refresh on auth endpoints themselves, or if we've already retried once
    const isAuthUrl = AUTH_URLS.some((u) => url.includes(u));
    if (!isAuthUrl && originalConfig && !originalConfig._retried && error.response?.status === 401) {
      originalConfig._retried = true;
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return api.request(originalConfig);
      }
      // Refresh failed — the session is genuinely dead. Only then redirect.
      clearSession();
      window.dispatchEvent(new Event('auth:logout'));
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Could not reach the server. Check your connection and try again.';
    }
    const data = error.response.data as { message?: string | string[] } | undefined;
    const message = data?.message;
    if (Array.isArray(message)) return message[0];
    return message || 'An error occurred';
  }
  // The auth provider passes the API message on as a plain Error.
  if (error instanceof Error && error.message) return error.message;
  return 'An unexpected error occurred';
}

export { api, API_BASE_URL };
