import axios from "axios";

const rawBaseUrl =
  import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1";
const cleanBaseUrl = rawBaseUrl.replace(/\/+$/, "");

export const api = axios.create({
  baseURL: cleanBaseUrl,
  withCredentials: true,
});

// Single-flight refresh promise shared by the Axios interceptor and WebSocket recovery
let refreshPromise = null;

// Endpoints that should NEVER trigger a token refresh attempt on 401
const NO_REFRESH_URLS = [
  "/developers/refresh-token",
  "/developers/login",
  "/developers/register",
  "/developers/forgot-password",
  "/developers/reset-password",
  "/auth/",
];

// Injected callbacks to avoid circular dependencies between Axios and state stores
let authCallbacks = {
  onTokenRefreshed: null,
  onAuthFailure: null,
};

export const setAxiosAuthCallbacks = ({ onTokenRefreshed, onAuthFailure }) => {
  if (onTokenRefreshed) authCallbacks.onTokenRefreshed = onTokenRefreshed;
  if (onAuthFailure) authCallbacks.onAuthFailure = onAuthFailure;
};

/**
 * Shared single-flight refresh helper so concurrent HTTP 401s and WebSocket
 * reconnects never race and invalidate a rotating refresh token.
 */
export const refreshDeveloperSession = () => {
  if (!refreshPromise) {
    refreshPromise = api
      .post("/developers/refresh-token", {}, { _skipRefresh: true })
      .then(async (res) => {
        if (authCallbacks.onTokenRefreshed) {
          await authCallbacks.onTokenRefreshed();
        }
        return res;
      })
      .catch((refreshError) => {
        const status = refreshError?.response?.status;
        if ((status === 401 || status === 403) && authCallbacks.onAuthFailure) {
          authCallbacks.onAuthFailure();
        }
        throw refreshError;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Check if this request should skip the refresh token flow
    const isExcluded =
      !originalRequest ||
      originalRequest._skipRefresh ||
      originalRequest._retry ||
      NO_REFRESH_URLS.some((url) => originalRequest.url?.includes(url));

    if (error.response?.status === 401 && !isExcluded) {
      originalRequest._retry = true;
      await refreshDeveloperSession();
      return api(originalRequest);
    }

    return Promise.reject(error);
  },
);

export default api;
