import React, { createContext, useContext, useEffect, useState } from 'react';
import { translations, type Language } from '../i18n/translations';
import { api } from '../lib/api';
import type { HealthResponse, ScanResult } from '../types';

export const ILLUSTRATIVE_EXAMPLE_RESULT: ScanResult = {
  id: 'illustrative-lottery-otp-demo',
  scan_type: 'message',
  input_preview:
    'Congratulations! You won ₹25,00,000. Click this link immediately and provide your bank OTP to receive your prize.',
  original_input:
    'Congratulations! You won ₹25,00,000. Click this link immediately and provide your bank OTP to receive your prize.',
  verdict: 'SCAM',
  risk_score: 96,
  risk_level: 'CRITICAL',
  status_color: 'RED',
  status_description: 'Strong evidence of malicious or fraudulent activity',
  evidence_tier: 'CONFIRMED_MALICIOUS',
  category: 'Lottery & OTP Financial Fraud',
  confidence: 95,
  summary:
    'This message combines an unsolicited ₹25,00,000 lottery prize claim with an urgent request for your bank OTP — a classic credential-theft scam.',
  red_flags: [
    'Promises an unexpected high-value cash prize (₹25,00,000) without prior verified entry.',
    'Explicitly asks for your bank OTP, which legitimate prize dispensers or banks never request.',
    'Uses artificial urgency ("immediately") to pressure you into clicking before verifying.',
    'Includes a call-to-action pushing you to click an unverified external link.',
  ],
  explanation:
    'Scammers use huge fake lottery wins to trigger excitement and haste so victims hand over their bank OTP. Once an OTP is shared, attackers can authorize instant transfers out of your bank account rather than depositing money.',
  recommended_action:
    'Delete and block the sender immediately, do not click any link or share an OTP, and report the number on cybercrime.gov.in or call 1930 if money was lost.',
  highlighted_terms: ['Congratulations! You won ₹25,00,000', 'Click this link', 'immediately', 'bank OTP'],
  evidence_links: [
    {
      title: 'National Cyber Crime Reporting Portal (India — Helpline 1930)',
      source: 'Ministry of Home Affairs',
      url: 'https://cybercrime.gov.in/',
    },
    {
      title: 'RBI Kehta Hai — Beware of Lottery & OTP Frauds',
      source: 'Reserve Bank of India',
      url: 'https://rbikehtahai.rbi.org.in/',
    },
  ],
  rule_score: 94,
  ai_score: 97,
  demo_mode: false,
  is_illustrative: true,
  saved_to_history: false,
  disclaimer:
    'Illustrative example (not a live result). Automated checks are AI-assisted risk assessments and are not guaranteed. Always verify through official channels.',
  created_at: new Date().toISOString(),
};

interface AppContextValue {
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
  saveHistoryConsent: boolean;
  setSaveHistoryConsent: (enabled: boolean) => void;
  lastResult: ScanResult | null;
  setLastResult: (res: ScanResult | null) => void;
  health: HealthResponse | null;
  refreshHealth: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('truthshield_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage errors
    }
    return 'dark';
  });

  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('truthshield_lang');
      if (saved === 'en' || saved === 'te') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });

  // Consent toggle is OFF by default per strict privacy requirement
  const [saveHistoryConsent, setSaveHistoryConsentState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('truthshield_save_consent') === 'true';
    } catch {
      return false;
    }
  });

  const [lastResult, setLastResult] = useState<ScanResult | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('truthshield_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem('truthshield_lang', next);
    } catch {
      // ignore
    }
  };

  const setSaveHistoryConsent = (enabled: boolean) => {
    setSaveHistoryConsentState(enabled);
    try {
      localStorage.setItem('truthshield_save_consent', String(enabled));
    } catch {
      // ignore
    }
  };

  const refreshHealth = async () => {
    try {
      const data = await api.getHealth();
      setHealth(data);
    } catch {
      // ignore offline check
    }
  };

  useEffect(() => {
    void refreshHealth();
  }, []);

  const t = (key: string): string => translations[lang][key] ?? translations.en[key] ?? key;

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        lang,
        setLang,
        t,
        saveHistoryConsent,
        setSaveHistoryConsent,
        lastResult,
        setLastResult,
        health,
        refreshHealth,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
