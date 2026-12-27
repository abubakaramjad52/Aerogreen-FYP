import axios from 'axios';
import { getConfiguredApiBaseUrl, getDefaultApiBaseUrl } from '../config/env';
import { clearAuthTokens, loadAuthTokens, saveAuthTokens } from '../utils/tokenStorage';

const apiClient = axios.create({
  baseURL: getDefaultApiBaseUrl(),
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

let memoryAccessToken = null;
let memoryRefreshToken = null;
let onUnauthorizedCallback = null;
let isRefreshing = false;
let refreshWaitQueue = [];

export async function initializeApiClient() {
  const baseUrl = await getConfiguredApiBaseUrl();
  apiClient.defaults.baseURL = baseUrl;
  return baseUrl;
}

export function setApiBaseUrlRuntime(url) {
  apiClient.defaults.baseURL = url;
}

export function setInMemoryTokens(accessToken, refreshToken) {
  memoryAccessToken = accessToken || null;
  memoryRefreshToken = refreshToken || null;
}

export function getCurrentAccessToken() {
  return memoryAccessToken;
}

export function getApiBaseOrigin() {
  const base = apiClient.defaults.baseURL || getDefaultApiBaseUrl();
  return base.replace(/\/api\/v1\/?$/, '');
}

export function registerUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

function flushRefreshQueue(error, newAccessToken = null) {
  refreshWaitQueue.forEach((item) => {
    if (error) {
      item.reject(error);
    } else {
      item.resolve(newAccessToken);
    }
  });
  refreshWaitQueue = [];
}

apiClient.interceptors.request.use(async (config) => {
  if (!memoryAccessToken) {
    const stored = await loadAuthTokens();
    if (stored?.accessToken) {
      memoryAccessToken = stored.accessToken;
      memoryRefreshToken = stored.refreshToken;
    }
  }
  if (memoryAccessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${memoryAccessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error?.response?.status;

    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/register') ||
      originalRequest?.url?.includes('/auth/refresh');

    if (status !== 401 || originalRequest?._retry || isAuthEndpoint) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        refreshWaitQueue.push({
          resolve: (token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(apiClient(originalRequest));
          },
          reject,
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const stored = await loadAuthTokens();
      const refreshToken = memoryRefreshToken || stored?.refreshToken;
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const refreshResponse = await axios.post(
        `${apiClient.defaults.baseURL}/auth/refresh`,
        { refresh_token: refreshToken },
        { timeout: 12000 },
      );

      const { access_token, refresh_token } = refreshResponse.data;
      setInMemoryTokens(access_token, refresh_token);
      if (stored?.rememberMe !== false) {
        await saveAuthTokens({
          gardenOwner: stored?.gardenOwner,
          accessToken: access_token,
          refreshToken: refresh_token,
          rememberMe: true,
        });
      }

      flushRefreshQueue(null, access_token);
      originalRequest.headers.Authorization = `Bearer ${access_token}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      flushRefreshQueue(refreshError, null);
      setInMemoryTokens(null, null);
      await clearAuthTokens();
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

export default apiClient;
