import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import type { SessionUser, Locale, Theme } from '@shared/types';

interface AuthValue {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  updatePrefs: (prefs: { locale?: Locale; theme?: Theme }) => Promise<void>;
  can: (key: string) => boolean;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const res = await api.get<{ user: SessionUser | null }>('/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    void refresh().finally(() => setLoading(false));
  }, []);

  const value = useMemo<AuthValue>(() => {
    const perms = new Set(user?.permissions ?? []);
    return {
      user,
      loading,
      login: async (email, password) => {
        const res = await api.post<{ user: SessionUser }>('/auth/login', { email, password });
        setUser(res.user);
      },
      logout: async () => {
        await api.post('/auth/logout');
        setUser(null);
      },
      refresh,
      updatePrefs: async (prefs) => {
        const res = await api.patch<{ user: SessionUser | null }>('/auth/preferences', prefs);
        if (res.user) setUser(res.user);
      },
      can: (key: string) => {
        if (!user) return false;
        if (user.accountType === 'ADMIN' || perms.has('*')) return true;
        return perms.has(key);
      },
    };
  }, [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
