import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { apiRequest, AuthSessionUser, loadStoredAuth, saveStoredAuth, StoredAuth } from './api';

interface AuthContextValue {
  user: AuthSessionUser | null;
  isAuthenticated: boolean;
  loginAdult: (email: string, password: string) => Promise<AuthSessionUser>;
  loginChild: (joinCode: string, childId: string, pin?: string) => Promise<AuthSessionUser>;
  enterChildMode: (childId: string, setupExitPin?: string) => Promise<AuthSessionUser>;
  exitChildMode: (exitPin: string) => Promise<AuthSessionUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => loadStoredAuth());

  const applyAuth = useCallback((next: StoredAuth | null) => {
    saveStoredAuth(next);
    setAuth(next);
  }, []);

  const loginAdult = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<StoredAuth>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email, password }),
      });
      applyAuth(res);
      return res.user;
    },
    [applyAuth],
  );

  const loginChild = useCallback(
    async (joinCode: string, childId: string, pin?: string) => {
      const res = await apiRequest<StoredAuth>('/auth/child/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ joinCode, childId, ...(pin ? { pin } : {}) }),
      });
      applyAuth(res);
      return res.user;
    },
    [applyAuth],
  );

  const enterChildMode = useCallback(
    async (childId: string, setupExitPin?: string) => {
      const res = await apiRequest<StoredAuth>('/auth/child-mode/enter', {
        method: 'POST',
        body: JSON.stringify({ childId, ...(setupExitPin ? { setupExitPin } : {}) }),
      });
      applyAuth(res);
      return res.user;
    },
    [applyAuth],
  );

  const exitChildMode = useCallback(
    async (exitPin: string) => {
      const res = await apiRequest<StoredAuth>('/auth/child-mode/exit', {
        method: 'POST',
        body: JSON.stringify({ exitPin }),
      });
      applyAuth(res);
      return res.user;
    },
    [applyAuth],
  );

  const logout = useCallback(async () => {
    const current = loadStoredAuth();
    if (current?.refreshToken) {
      try {
        await apiRequest('/auth/logout', {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ refreshToken: current.refreshToken }),
        });
      } catch {
        // Bỏ qua lỗi mạng khi đăng xuất cục bộ
      }
    }
    applyAuth(null);
  }, [applyAuth]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: auth?.user ?? null,
      isAuthenticated: Boolean(auth?.accessToken && auth?.user),
      loginAdult,
      loginChild,
      enterChildMode,
      exitChildMode,
      logout,
    }),
    [auth, loginAdult, loginChild, enterChildMode, exitChildMode, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng bên trong AuthProvider');
  return ctx;
}
