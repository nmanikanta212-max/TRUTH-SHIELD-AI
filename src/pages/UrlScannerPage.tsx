import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link2, Lock, Shield } from 'lucide-react';
import { ScanningOverlay } from '../components/ScanningOverlay';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

const SAMPLE_URLS = [
  {
    label: 'Official Bank Portal (Verified)',
    url: 'https://onlinesbi.sbi',
    note: 'Genuine official State Bank of India portal verified via registry & live web search',
  },
  {
    label: 'Fake Bank Lookalike Phishing',
    url: 'http://sbi-kyc-verify-online.xyz/secure/otp',
    note: 'Impersonates SBI on an unofficial .xyz domain over unencrypted HTTP',
  },
  {
    label: 'Lookalike Brand Phishing',
    url: 'http://amaz0n-verify-account.xyz/secure/login?kyc=urgent',
    note: 'Typosquatted Amazon brand + HTTP + suspicious .xyz TLD',
  },
  {
    label: 'Raw IP Banking Spoof',
    url: 'http://185.199.108.153/sbi-yono-kyc-update/otp',
    note: 'IP-hosted link using banking keywords',
  },
];

export function UrlScannerPage() {
  const { t, saveHistoryConsent, setSaveHistoryConsent, setLastResult } = useApp();
  const navigate = useNavigate();

  const [url, setUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim().length < 4) {
      setError('Please enter a link or domain to inspect.');
      return;
    }
    setError(null);
    setScanning(true);
    try {
      const result = await api.analyzeUrl(url, saveHistoryConsent);
      setLastResult(result);
      navigate('/results');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze this URL.');
      setScanning(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-2">
        <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 text-sm font-semibold">
          <Link2 className="w-5 h-5" />
          <span>Module C · Server-Side Link Protection</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t('urlScannerTitle')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {t('urlScannerSubtitle')}
        </p>
      </div>

      {scanning ? (
        <ScanningOverlay scanType="url" title={t('scanningTitle')} />
      ) : (
        <form
          onSubmit={handleScan}
          className="rounded-2xl border border-emerald-500/30 bg-white dark:bg-[#0B1120] p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-2">
            <label htmlFor="url-input" className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('urlInputLabel')}
            </label>
            <input
              id="url-input"
              type="text"
              maxLength={2048}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example-link.xyz/verify-account"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-4 py-3.5 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="rounded-xl bg-emerald-500/8 border border-emerald-500/25 p-3.5 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <p>{t('urlSafetyNote')}</p>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={saveHistoryConsent}
              onChange={(e) => setSaveHistoryConsent(e.target.checked)}
              className="rounded border-slate-400 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Save this URL scan to History</span>
          </label>

          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {error}
            </p>
          )}

          <div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <Shield className="w-4 h-4" />
              <span>{t('urlScanButton')}</span>
            </button>
          </div>
        </form>
      )}

      {/* Sample URLs */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-700 dark:text-slate-300">
          Sample Links to Test Safely
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SAMPLE_URLS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setUrl(sample.url);
                setError(null);
              }}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] hover:border-emerald-500/60 p-4 transition-colors space-y-1.5"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-white">{sample.label}</div>
              <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400 truncate">{sample.url}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{sample.note}</div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
