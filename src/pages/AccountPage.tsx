import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  History,
  KeyRound,
  LogOut,
  Plus,
  Search,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { HistoryItem, StatusColor } from '../types';

type AccountTab = 'profile' | 'scans' | 'trusted' | 'security';

interface TrustedDomain {
  id: string;
  domain: string;
  label: string;
  created_at: string;
}

const STATUS_TEXT: Record<StatusColor, string> = {
  GREEN: 'text-emerald-600 dark:text-emerald-400',
  YELLOW: 'text-amber-600 dark:text-amber-400',
  ORANGE: 'text-orange-600 dark:text-orange-400',
  RED: 'text-red-600 dark:text-red-400',
};

export function AccountPage() {
  const { setLastResult } = useApp();
  const {
    user,
    summary,
    isAuthenticated,
    register,
    login,
    logout,
    logoutAll,
    refreshProfile,
    updateProfile,
    changePassword,
    deleteAccount,
  } = useAuth();
  const navigate = useNavigate();

  // Sign-In / Sign-Up Form State
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Authenticated Account Center State
  const [tab, setTab] = useState<AccountTab>('profile');

  // Profile form state
  const [profileName, setProfileName] = useState('');
  const [prefLang, setPrefLang] = useState<'en' | 'te'>('en');
  const [prefTheme, setPrefTheme] = useState<'dark' | 'light'>('dark');
  const [autoSave, setAutoSave] = useState(false);
  const [alertLevel, setAlertLevel] = useState<'ALL' | 'HIGH_ONLY'>('ALL');
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Personal Scans state
  const [scans, setScans] = useState<HistoryItem[]>([]);
  const [scansSearch, setScansSearch] = useState('');
  const [scansLoading, setScansLoading] = useState(false);
  const [scansErr, setScansErr] = useState<string | null>(null);
  const [confirmClearScans, setConfirmClearScans] = useState(false);

  // Trusted Domains state
  const [domains, setDomains] = useState<TrustedDomain[]>([]);
  const [newDomain, setNewDomain] = useState('');
  const [newDomainLabel, setNewDomainLabel] = useState('');
  const [domainErr, setDomainErr] = useState<string | null>(null);
  const [domainBusy, setDomainBusy] = useState(false);

  // Security & Data state
  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePw, setDeletePw] = useState('');
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setProfileName(user.name);
    setPrefLang(user.preferred_language);
    setPrefTheme(user.preferred_theme);
    setAutoSave(user.auto_save_history);
    setAlertLevel(user.alert_level);
    setEcName(user.emergency_contact_name);
    setEcPhone(user.emergency_contact_phone);
  }, [user]);

  useEffect(() => {
    if (!isAuthenticated) return;
    void refreshProfile().catch(() => {
      // session refresh failed silently if expired
    });
  }, [isAuthenticated, refreshProfile]);

  useEffect(() => {
    if (!isAuthenticated || tab !== 'scans') return;
    let active = true;
    setScansLoading(true);
    setScansErr(null);
    const timer = setTimeout(() => {
      api
        .getAccountScans(scansSearch)
        .then((res) => {
          if (active) setScans(res.items);
        })
        .catch((err) => {
          if (active) setScansErr(err instanceof Error ? err.message : 'Unable to load your saved scans.');
        })
        .finally(() => {
          if (active) setScansLoading(false);
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isAuthenticated, tab, scansSearch]);

  useEffect(() => {
    if (!isAuthenticated || tab !== 'trusted') return;
    let active = true;
    setDomainErr(null);
    api
      .getTrustedDomains()
      .then((res) => {
        if (active) setDomains(res.items);
      })
      .catch((err) => {
        if (active) setDomainErr(err instanceof Error ? err.message : 'Unable to load trusted domains.');
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, tab]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        await register({ name: authName, email: authEmail, password: authPassword });
      } else {
        await login({ email: authEmail, password: authPassword });
      }
      setAuthPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setProfileBusy(true);
    try {
      await updateProfile({
        name: profileName,
        preferred_language: prefLang,
        preferred_theme: prefTheme,
        auto_save_history: autoSave,
        alert_level: alertLevel,
        emergency_contact_name: ecName,
        emergency_contact_phone: ecPhone,
      });
      setProfileMsg('Profile and protection preferences saved.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setProfileBusy(false);
    }
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setDomainErr(null);
    setDomainBusy(true);
    try {
      const res = await api.addTrustedDomain(newDomain, newDomainLabel);
      setDomains((prev) => [res.item, ...prev]);
      setNewDomain('');
      setNewDomainLabel('');
      await refreshProfile();
    } catch (err) {
      setDomainErr(err instanceof Error ? err.message : 'Could not add domain.');
    } finally {
      setDomainBusy(false);
    }
  };

  const handleDeleteDomain = async (id: string) => {
    setDomainErr(null);
    try {
      await api.deleteTrustedDomain(id);
      setDomains((prev) => prev.filter((d) => d.id !== id));
      await refreshProfile();
    } catch (err) {
      setDomainErr(err instanceof Error ? err.message : 'Unable to remove domain.');
    }
  };

  const handleDeleteScan = async (id: string) => {
    setScansErr(null);
    try {
      await api.deleteAccountScan(id);
      setScans((prev) => prev.filter((s) => s.id !== id));
      await refreshProfile();
    } catch (err) {
      setScansErr(err instanceof Error ? err.message : 'Unable to delete scan.');
    }
  };

  const handleClearScans = async () => {
    setScansErr(null);
    try {
      await api.clearAccountScans();
      setScans([]);
      setConfirmClearScans(false);
      await refreshProfile();
    } catch (err) {
      setScansErr(err instanceof Error ? err.message : 'Unable to clear scans.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    if (newPw.length < 8) {
      setPwErr('New password must be at least 8 characters long.');
      return;
    }
    setPwBusy(true);
    try {
      const msg = await changePassword(currPw, newPw);
      setPwMsg(msg);
      setCurrPw('');
      setNewPw('');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Password update failed.');
    } finally {
      setPwBusy(false);
    }
  };

  const handleExportData = async () => {
    setExportMsg(null);
    try {
      const data = await api.exportAccountData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `truth-shield-account-${user?.id.slice(0, 8) || 'export'}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportMsg('Your account data JSON archive has been downloaded.');
    } catch {
      setExportMsg('Unable to export account data right now.');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteErr(null);
    setDeleteBusy(true);
    try {
      await deleteAccount(deletePw);
      setDeletePw('');
      setShowDeleteConfirm(false);
    } catch (err) {
      setDeleteErr(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setDeleteBusy(false);
    }
  };

  // Unauthenticated View: Sign In / Create Account
  if (!isAuthenticated || !user) {
    return (
      <div className="max-w-lg mx-auto py-4 space-y-6">
        <div className="space-y-2 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-500/30 text-blue-600 dark:text-blue-400">
            <User className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {authMode === 'login' ? 'Sign In to AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM' : 'Create Your Account'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Save your personal scan archive, maintain your trusted domains list, sync Telugu/English preferences, and configure emergency contacts.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-5">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                authMode === 'login'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
              className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                authMode === 'register'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Ravi Kumar"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                maxLength={180}
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password {authMode === 'register' ? '(min. 8 characters)' : ''}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showAuthPassword ? 'text' : 'password'}
                  required
                  minLength={authMode === 'register' ? 8 : 1}
                  maxLength={128}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 pl-3.5 pr-10 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowAuthPassword((p) => !p)}
                  aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  {showAuthPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {authBusy
                ? 'Please wait...'
                : authMode === 'login'
                  ? 'Sign In'
                  : 'Create Free Account'}
            </button>
          </form>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800">
            Security note: Passwords are salted and hashed on the server using scrypt, and active session tokens stay in browser memory rather than local storage.
          </p>
        </div>
      </div>
    );
  }

  // Authenticated Account Center
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Account Center · Member since{' '}
            <span className="font-mono tabular-nums">
              {new Date(user.created_at).toLocaleDateString()}
            </span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {user.name}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{user.email}</p>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-400 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Personal Account KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">My Saved Scans</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {summary?.personal_scans_count ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">High-Risk Caught</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-red-600 dark:text-red-400 mt-1">
            {summary?.high_risk_caught ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Trusted Domains</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {summary?.trusted_domains_count ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Sessions</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400 mt-1">
            {summary?.active_sessions ?? 1}
          </div>
        </div>
      </section>

      {/* Segmented Section Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit max-w-full overflow-x-auto">
        {(
          [
            { id: 'profile', label: 'Profile & Preferences', icon: User },
            { id: 'scans', label: 'My Saved Scans', icon: History },
            { id: 'trusted', label: 'Trusted Domains', icon: Globe },
            { id: 'security', label: 'Security & Data', icon: KeyRound },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              tab === id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Profile & Protection Preferences */}
      {tab === 'profile' && (
        <form
          onSubmit={handleProfileSave}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-5"
        >
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Profile & Safety Preferences
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Display Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-lang" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Preferred Interface Language
              </label>
              <select
                id="prof-lang"
                value={prefLang}
                onChange={(e) => setPrefLang(e.target.value as 'en' | 'te')}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-theme" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Default Appearance
              </label>
              <select
                id="prof-theme"
                value={prefTheme}
                onChange={(e) => setPrefTheme(e.target.value as 'dark' | 'light')}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="dark">Dark Mode</option>
                <option value="light">Light Mode</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-alert" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Auto-Shield Alert Sensitivity
              </label>
              <select
                id="prof-alert"
                value={alertLevel}
                onChange={(e) => setAlertLevel(e.target.value as 'ALL' | 'HIGH_ONLY')}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="ALL">Alert on Medium, High & Critical</option>
                <option value="HIGH_ONLY">Alert on High & Critical Only</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Personal Emergency Contact (Optional — quick reference if targeted by fraud)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                maxLength={80}
                value={ecName}
                onChange={(e) => setEcName(e.target.value)}
                placeholder="Trusted family member / IT contact name"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
              <input
                type="tel"
                maxLength={32}
                value={ecPhone}
                onChange={(e) => setEcPhone(e.target.value)}
                placeholder="Phone number (e.g. +91 98XXX XXXXX)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoSave}
              onChange={(e) => setAutoSave(e.target.checked)}
              className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
            />
            <span>Automatically save my scans to my private account history (PII masked)</span>
          </label>

          {profileErr && <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">{profileErr}</p>}
          {profileMsg && (
            <div role="status" className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>{profileMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={profileBusy}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            {profileBusy ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      )}

      {/* TAB 2: Private User Saved Scans */}
      {tab === 'scans' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={scansSearch}
                onChange={(e) => setScansSearch(e.target.value)}
                placeholder="Search your private saved scans..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            {scans.length > 0 && !confirmClearScans && (
              <button
                type="button"
                onClick={() => setConfirmClearScans(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>

          {confirmClearScans && (
            <div className="rounded-xl border border-red-500/40 bg-red-50 dark:bg-red-950/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-red-800 dark:text-red-200 font-medium">
                Delete all {scans.length} saved scans from your account?
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClearScans(false)}
                  className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleClearScans}
                  className="px-3 py-1 rounded-lg bg-red-600 text-white font-semibold"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}

          {scansErr && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {scansErr}
            </p>
          )}

          {scansLoading ? (
            <div className="space-y-2.5 animate-pulse">
              <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
          ) : scans.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <Shield className="w-7 h-7 mx-auto text-slate-400" />
              <p>No private scans saved to your account yet. Enable Save Scan History while scanning to store them here.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {scans.map((item) => (
                <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-white break-words line-clamp-2">
                      {item.masked_input}
                    </p>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-1.5">
                      <span className="capitalize">{item.scan_type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(item.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`font-mono text-sm font-bold tabular-nums ${STATUS_TEXT[item.status_color]}`}>
                      {item.risk_score}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setLastResult(item.result);
                        navigate('/results');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:border-blue-500"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteScan(item.id)}
                      aria-label="Delete scan"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Personal Trusted Domains */}
      {tab === 'trusted' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              My Trusted Domains Reference List
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Keep your verified bank, employer, and government domains in one place so you can instantly compare against suspicious lookalike links.
            </p>
          </div>

          <form onSubmit={handleAddDomain} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              required
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="onlinesbi.sbi"
              className="sm:col-span-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              required
              value={newDomainLabel}
              onChange={(e) => setNewDomainLabel(e.target.value)}
              placeholder="Label (e.g. Official SBI Portal)"
              className="sm:col-span-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={domainBusy}
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </form>

          {domainErr && <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">{domainErr}</p>}

          {domains.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No trusted domains saved yet. Add your official bank or school/work domains above.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {domains.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      {item.domain}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{item.label}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteDomain(item.id)}
                    aria-label={`Remove ${item.domain}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: Security, Password, Data Export & Delete Account */}
      {tab === 'security' && (
        <div className="space-y-6">
          {/* Change Password */}
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Change Password
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="curr-pw" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Current Password
                </label>
                <input
                  id="curr-pw"
                  type="password"
                  required
                  value={currPw}
                  onChange={(e) => setCurrPw(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="new-pw" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  New Password (min. 8 chars)
                </label>
                <input
                  id="new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            {pwErr && <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">{pwErr}</p>}
            {pwMsg && <p role="status" className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{pwMsg}</p>}
            <button
              type="submit"
              disabled={pwBusy}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60"
            >
              {pwBusy ? 'Updating...' : 'Update Password'}
            </button>
          </form>

          {/* Sessions & Data Portability */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Sessions & Data Control
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExportData}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-500"
              >
                <Download className="w-4 h-4" />
                <span>Download My Data (JSON)</span>
              </button>

              <button
                type="button"
                onClick={logoutAll}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out All Devices ({summary?.active_sessions ?? 1})</span>
              </button>
            </div>
            {exportMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{exportMsg}</p>}
          </section>

          {/* Danger Zone: Delete Account */}
          <section className="rounded-2xl border border-red-500/35 bg-red-50/50 dark:bg-red-950/20 p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-red-700 dark:text-red-400">
                Delete Account Permanently
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                This permanently removes your profile, active sessions, trusted domains, and all saved account scans.
              </p>
            </div>

            {!showDeleteConfirm ? (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-red-500/50 text-red-700 dark:text-red-300 hover:bg-red-600 hover:text-white transition-colors"
              >
                Delete My Account
              </button>
            ) : (
              <form onSubmit={handleDeleteAccount} className="space-y-3 max-w-md">
                <input
                  type="password"
                  required
                  value={deletePw}
                  onChange={(e) => setDeletePw(e.target.value)}
                  placeholder="Enter your password to confirm deletion"
                  className="w-full rounded-xl border border-red-400/60 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
                {deleteErr && <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">{deleteErr}</p>}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteConfirm(false);
                      setDeletePw('');
                      setDeleteErr(null);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={deleteBusy}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-60"
                  >
                    {deleteBusy ? 'Deleting...' : 'Permanently Delete Account'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
