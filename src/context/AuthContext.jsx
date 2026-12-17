import React, { createContext, useCallback, useEffect, useState } from 'react';
import {
  initializeApiClient,
  registerUnauthorizedHandler,
  setInMemoryTokens,
} from '../services/apiClient';
import { authService } from '../services/authService';
import { clearAuthTokens, loadAuthTokens, saveAuthTokens } from '../utils/tokenStorage';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionError, setSessionError] = useState(null);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null);
      setInMemoryTokens(null, null);
    });

    let active = true;
    async function restoreSession() {
      try {
        await initializeApiClient();
        const stored = await loadAuthTokens();
        if (!stored?.accessToken) {
          return;
        }
        setInMemoryTokens(stored.accessToken, stored.refreshToken);
        const me = await authService.getMe();
        if (active) {
          setUser(me);
        }
      } catch {
        setInMemoryTokens(null, null);
        await clearAuthTokens();
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  async function login({ identifier, password, rememberMe = true }) {
    setSessionError(null);
    const data = await authService.login({
      identifier,
      password,
      remember_me: rememberMe,
    });
    setInMemoryTokens(data.access_token, data.refresh_token);
    if (rememberMe) {
      await saveAuthTokens({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        rememberMe: true,
      });
    } else {
      await clearAuthTokens();
    }
    setUser(data.user);
    return data.user;
  }

  const refreshUser = useCallback(async () => {
    const me = await authService.getMe();
    setUser(me);
    return me;
  }, []);

  async function logout() {
    try {
      const stored = await loadAuthTokens();
      await authService.logout(stored?.refreshToken || null);
    } catch {
      // Proceed with local session teardown even if network is unreachable
    } finally {
      setInMemoryTokens(null, null);
      await clearAuthTokens();
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        isAuthenticated: Boolean(user),
        isInitializing,
        sessionError,
        login,
        logout,
        refreshUser,
      }}>
      {children}
    </AuthContext.Provider>
  );
}
