import React, { createContext, useCallback, useContext, useState } from 'react';
import { setApiAuthToken } from '../lib/api';
import { useApp } from './AppContext';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  preferred_language: 'en' | 'te';
  preferred_theme: 'dark' | 'light';
  auto_save_history: boolean;
  alert_level: 'ALL' | 'HIGH_ONLY';
  emergency_contact_name: string;
  emergency_contact_phone: string;
  created_at: string;
  updated_at: string;
}

export interface AccountSummary {
  active_sessions: number;
  personal_scans_count: number;
  high_risk_caught: number;
  trusted_domains_count: number;
}

interface AuthContextValue {
  user: UserProfile | null;
  summary: AccountSummary | null;
  token: string | null;
  isAuthenticated: boolean;
  register: (payload: { name: string; email: string; password: string }) => Promise<void>;
  login: (payload: { email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<UserProfile, 'name' | 'preferred_language' | 'preferred_theme' | 'auto_save_history' | 'alert_level' | 'emergency_contact_name' | 'emergency_contact_phone'>>) => Promise<void>;
  changePassword: (current_password: string, new_password: string) => Promise<string>;
  deleteAccount: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function authFetch<T>(url: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Security: Bearer session token is kept strictly in JS/React memory (never localStorage/sessionStorage)
  const [user, setUser] = useState<UserProfile | null>(null);
  const [summary, setSummary] = useState<AccountSummary | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const { setLang, setSaveHistoryConsent, setTheme } = useApp();

  const applyPreferences = useCallback(
    (profile: UserProfile) => {
      setLang(profile.preferred_language);
      setSaveHistoryConsent(profile.auto_save_history);
      setTheme(profile.preferred_theme);
    },
    [setLang, setSaveHistoryConsent, setTheme]
  );

  const register = useCallback(
    async (payload: { name: string; email: string; password: string }) => {
      const res = await authFetch<{ user: UserProfile; token: string; summary: AccountSummary }>(
        '/api/auth/register',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      setApiAuthToken(res.token);
      setToken(res.token);
      setUser(res.user);
      setSummary(res.summary);
    },
    []
  );

  const login = useCallback(
    async (payload: { email: string; password: string }) => {
      const res = await authFetch<{ user: UserProfile; token: string; summary: AccountSummary }>(
        '/api/auth/login',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      setApiAuthToken(res.token);
      setToken(res.token);
      setUser(res.user);
      setSummary(res.summary);
      applyPreferences(res.user);
    },
    [applyPreferences]
  );

  const clearSession = useCallback(() => {
    setApiAuthToken(null);
    setToken(null);
    setUser(null);
    setSummary(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (token) {
        await authFetch('/api/auth/logout', { method: 'POST' }, token);
      }
    } finally {
      clearSession();
    }
  }, [clearSession, token]);

  const logoutAll = useCallback(async () => {
    if (!token) return;
    try {
      await authFetch('/api/auth/logout-all', { method: 'POST' }, token);
    } finally {
      clearSession();
    }
  }, [clearSession, token]);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    const res = await authFetch<{ user: UserProfile; summary: AccountSummary }>(
      '/api/account/me',
      { method: 'GET' },
      token
    );
    setUser(res.user);
    setSummary(res.summary);
  }, [token]);

  const updateProfile = useCallback(
    async (
      patch: Partial<
        Pick<
          UserProfile,
          | 'name'
          | 'preferred_language'
          | 'preferred_theme'
          | 'auto_save_history'
          | 'alert_level'
          | 'emergency_contact_name'
          | 'emergency_contact_phone'
        >
      >
    ) => {
      if (!token) throw new Error('Please sign in first.');
      const res = await authFetch<{ user: UserProfile; summary: AccountSummary }>(
        '/api/account/profile',
        { method: 'PATCH', body: JSON.stringify(patch) },
        token
      );
      setUser(res.user);
      setSummary(res.summary);
      applyPreferences(res.user);
    },
    [applyPreferences, token]
  );

  const changePassword = useCallback(
    async (current_password: string, new_password: string): Promise<string> => {
      if (!token) throw new Error('Please sign in first.');
      const res = await authFetch<{ success: boolean; message: string }>(
        '/api/account/change-password',
        { method: 'POST', body: JSON.stringify({ current_password, new_password }) },
        token
      );
      await refreshProfile();
      return res.message;
    },
    [refreshProfile, token]
  );

  const deleteAccount = useCallback(
    async (password: string) => {
      if (!token) throw new Error('Please sign in first.');
      await authFetch('/api/account/me', { method: 'DELETE', body: JSON.stringify({ password }) }, token);
      clearSession();
    },
    [clearSession, token]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        summary,
        token,
        isAuthenticated: Boolean(user && token),
        register,
        login,
        logout,
        logoutAll,
        refreshProfile,
        updateProfile,
        changePassword,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
