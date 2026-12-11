import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  History,
  Info,
  Languages,
  LayoutDashboard,
  Link2,
  Mail,
  Menu,
  MessageSquareWarning,
  Moon,
  Newspaper,
  Shield,
  ShieldAlert,
  Smartphone,
  Sun,
  User,
  X,
} from 'lucide-react';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useAutoShield } from '../context/AutoShieldContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    theme,
    toggleTheme,
    lang,
    setLang,
    t,
    saveHistoryConsent,
    setSaveHistoryConsent,
    setLastResult,
    health,
  } = useApp();
  const { activeAlert, dismissAlert } = useAutoShield();
  const { user, isAuthenticated } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const primaryLinks = [
    { to: '/dashboard', label: t('navDashboard') },
    { to: '/scan/message', label: t('navMessage') },
    { to: '/scan/url', label: t('navUrl') },
    { to: '/scan/news', label: t('navNews') },
    { to: '/shield', label: t('navShield') },
  ];

  const allNavItems = [
    { to: '/', label: t('navHome'), icon: Shield },
    { to: '/dashboard', label: t('navDashboard'), icon: LayoutDashboard },
    { to: '/shield', label: t('navShield'), icon: Smartphone },
    { to: '/scan/message', label: t('navMessage'), icon: MessageSquareWarning },
    { to: '/scan/url', label: t('navUrl'), icon: Link2 },
    { to: '/scan/news', label: t('navNews'), icon: Newspaper },
    { to: '/history', label: t('navHistory'), icon: History },
    { to: '/account', label: isAuthenticated && user ? user.name : t('navAccount'), icon: User },
    { to: '/awareness', label: t('navAwareness'), icon: BookOpen },
    { to: '/about', label: t('navAbout'), icon: Info },
    { to: '/contact', label: t('navContact'), icon: Mail },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#060A14] dark:text-slate-100 transition-colors duration-200">
      {/* Sticky Primary Top Bar — Strict 3-Zone Contract, compact height for portrait & landscape */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#060A14]/90 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto safe-px h-14 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <Link
            to="/"
            title="AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM"
            className="font-display text-xs sm:text-sm font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 min-w-0 max-w-[230px] sm:max-w-[360px] xl:max-w-[440px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
          >
            <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <span className="truncate">AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM</span>
          </Link>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            {primaryLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: 1 primary action (plus mobile menu button on small/tablet screens) */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/scan/message"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              {t('ctaStartScan')}
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation and settings menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Non-sticky Workspace Utility Bar (Install App, Language, Theme, Consent, Secondary Pages) */}
      <div className="border-b border-slate-200/70 dark:border-slate-800/70 bg-slate-100/70 dark:bg-[#0B1120]/80">
        <div className="max-w-[1280px] mx-auto safe-px py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="hidden md:flex items-center gap-4 text-slate-600 dark:text-slate-400">
            <Link
              to="/history"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap ${
                location.pathname === '/history' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
              }`}
            >
              {t('navHistory')}
            </Link>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <Link
              to="/awareness"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap ${
                location.pathname === '/awareness' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
              }`}
            >
              {t('navAwareness')}
            </Link>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <Link
              to="/about"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap ${
                location.pathname === '/about' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
              }`}
            >
              {t('navAbout')}
            </Link>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <Link
              to="/contact"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap ${
                location.pathname === '/contact' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
              }`}
            >
              {t('navContact')}
            </Link>
          </div>

          <div className="flex items-center flex-wrap gap-2 sm:gap-2.5 ml-auto">
            {/* Account / Sign In Link */}
            <Link
              to="/account"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap ${
                location.pathname === '/account'
                  ? 'border-blue-500 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 hover:border-blue-500/50'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span className="max-w-[120px] truncate">
                {isAuthenticated && user ? user.name : 'Sign In / Account'}
              </span>
            </Link>

            {/* In-App Phone Install Button (hides when already installed standalone) */}
            <PWAInstallButton variant="compact" />

            {/* Consent Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={saveHistoryConsent}
              onClick={() => setSaveHistoryConsent(!saveHistoryConsent)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:border-blue-500/50 transition-colors whitespace-nowrap"
              title={t('privacyShort')}
            >
              <span className="font-medium">{t('saveHistoryLabel')}:</span>
              <span
                className={`font-semibold ${
                  saveHistoryConsent ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {saveHistoryConsent ? t('saveHistoryOn') : t('saveHistoryOff')}
              </span>
            </button>

            {/* Language Segmented Switch */}
            <div
              className="inline-flex items-center p-0.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70"
              role="group"
              aria-label="Language Selector"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('te')}
                className={`px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  lang === 'te'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                తెలుగు
              </button>
            </div>

            {/* Dark / Light Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 hover:border-blue-500/50 transition-colors whitespace-nowrap"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-600" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Auto-Shield Interception Alert Banner (when automatic clipboard/share/test check detects a threat) */}
      {activeAlert && (
        <div
          role="alert"
          className="bg-red-600 text-white border-b border-red-700"
        >
          <div className="max-w-[1280px] mx-auto safe-px py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <p className="font-semibold truncate">
                24/7 Auto-Shield Alert: {activeAlert.result.risk_level} RISK ({activeAlert.result.risk_score}/100) — {activeAlert.result.category}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setLastResult(activeAlert.result);
                  dismissAlert();
                  navigate('/results');
                }}
                className="px-3 py-1 rounded-md bg-white text-red-700 font-semibold text-xs hover:bg-red-50 transition-colors whitespace-nowrap"
              >
                Inspect Report
              </button>
              <button
                type="button"
                onClick={dismissAlert}
                aria-label="Dismiss alert"
                className="p-1 rounded hover:bg-red-700 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Honest Demo Mode Banner (shown strictly when backend reports Demo Mode) */}
      {health?.demo_mode && (
        <div
          role="status"
          className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200"
        >
          <div className="max-w-[1280px] mx-auto safe-px py-2 flex items-center gap-2.5 text-xs sm:text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <p className="font-medium">{t('demoBanner')}</p>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto safe-px py-6 sm:py-8 lg:py-10">
        {children}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#080D1A]">
        <div className="max-w-[1280px] mx-auto safe-px py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div className="space-y-2">
            <div className="font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span className="text-xs sm:text-sm leading-snug">AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-sm">
              {t('taglinePrimary')} · {t('privacyShort')}
            </p>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400 content-start">
            <Link to="/dashboard" className="hover:text-blue-600 dark:hover:text-blue-400">{t('navDashboard')}</Link>
            <Link to="/shield" className="hover:text-blue-600 dark:hover:text-blue-400">{t('navShield')}</Link>
            <Link to="/scan/message" className="hover:text-blue-600 dark:hover:text-blue-400">{t('navMessage')}</Link>
            <Link to="/scan/url" className="hover:text-blue-600 dark:hover:text-blue-400">{t('navUrl')}</Link>
            <Link to="/scan/news" className="hover:text-blue-600 dark:hover:text-blue-400">{t('navNews')}</Link>
            <Link to="/history" className="hover:text-blue-600 dark:hover:text-blue-400">{t('navHistory')}</Link>
            <Link to="/awareness" className="hover:text-blue-600 dark:hover:text-blue-400">{t('navAwareness')}</Link>
            <Link to="/about" className="hover:text-blue-600 dark:hover:text-blue-400">{t('navAbout')}</Link>
            <Link to="/contact" className="hover:text-blue-600 dark:hover:text-blue-400">{t('navContact')}</Link>
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-400 md:text-right space-y-1">
            <p className="font-medium text-slate-800 dark:text-slate-200">
              India Cybercrime Helpline: <span className="font-mono tabular-nums">1930</span>
            </p>
            <p>
              Official Portal:{' '}
              <a
                href="https://cybercrime.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 hover:underline"
              >
                cybercrime.gov.in
              </a>
            </p>
            <p className="text-slate-500 dark:text-slate-500 pt-1">
              AI-assisted verification — never a guarantee.
            </p>
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      {/* Mobile / Tablet Responsive Drawer (Portrait & Landscape scrollable) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-80 max-w-[85vw] h-full overflow-y-auto bg-white dark:bg-[#0B1120] border-l border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-xs leading-snug text-slate-900 dark:text-white pr-2">
                AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <PWAInstallButton variant="primary" />

            <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
              {allNavItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Languages className="w-4 h-4" /> Language
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2.5 py-1.5 rounded text-xs font-medium ${
                      lang === 'en' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('te')}
                    className={`px-2.5 py-1.5 rounded text-xs font-medium ${
                      lang === 'te' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    తెలుగు
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="w-full py-2.5 px-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium flex items-center justify-center gap-2 text-slate-700 dark:text-slate-200"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
                <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
