import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Newspaper, Shield } from 'lucide-react';
import { ScanningOverlay } from '../components/ScanningOverlay';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

const SAMPLE_NEWS = [
  {
    label: 'Fake UPI Fee News (Debunked on Google)',
    headline: 'BREAKING: RBI announces Rs 500 mandatory fee on every UPI transaction from tomorrow!',
    text: 'SHOCKING! Reserve Bank of India has secretly ordered banks to charge Rs 500 fee on every UPI payment from tomorrow. Forward this alert to 10 WhatsApp groups before it is deleted!',
    url: '',
  },
  {
    label: 'Real News (Corroborated on Google)',
    headline: 'ISRO successfully conducts 2nd integrated air drop test for Gaganyaan mission',
    text: 'ISRO successfully conducted the second integrated air drop test as part of preparations for the Gaganyaan human spaceflight mission, as reported by News On AIR and major Indian outlets.',
    url: '',
  },
  {
    label: 'Miracle Health Chain Forward',
    headline: 'SHOCKING TRUTH!! Doctors hate this 100% cure for diabetes in 3 days!',
    text: 'WHO secretly confirmed drinking hot lemon water with turmeric at 5 AM cures diabetes and cancer in 3 days. The media refuses to tell you this! Forward this to 10 groups before it is deleted!',
    url: '',
  },
  {
    label: 'Telugu Viral Rumor',
    headline: 'షాకింగ్ నిజం! రేపటి నుండి అన్ని ఏటీఎంలు 5 రోజులు బంద్!',
    text: 'రేపటి నుండి దేశవ్యాప్తంగా అన్ని బ్యాంక్ ఏటీఎంలు 5 రోజులు మూసివేయబడతాయని ఆర్బీఐ రహస్యంగా ఆదేశించింది. తొలగించకముందే 10 మందికి షేర్ చేయండి.',
    url: '',
  },
];

export function NewsScannerPage() {
  const { t, saveHistoryConsent, setSaveHistoryConsent, setLastResult } = useApp();
  const navigate = useNavigate();

  const [headline, setHeadline] = useState('');
  const [text, setText] = useState('');
  const [articleUrl, setArticleUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (headline.trim().length < 5 && text.trim().length < 10 && articleUrl.trim().length < 8) {
      setError('Please enter a news headline, claim text, or article URL.');
      return;
    }
    setError(null);
    setScanning(true);
    try {
      const result = await api.analyzeNews({
        headline,
        text,
        article_url: articleUrl,
        save_to_history: saveHistoryConsent,
      });
      setLastResult(result);
      navigate('/results');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify this news claim.');
      setScanning(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-2">
        <div className="flex items-center gap-2.5 text-purple-600 dark:text-purple-400 text-sm font-semibold">
          <Newspaper className="w-5 h-5" />
          <span>Module B · Misinformation & Fact Verification</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t('newsScannerTitle')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {t('newsScannerSubtitle')}
        </p>
      </div>

      {scanning ? (
        <ScanningOverlay scanType="news" title={t('scanningTitle')} />
      ) : (
        <form
          onSubmit={handleScan}
          className="rounded-2xl border border-purple-500/30 bg-white dark:bg-[#0B1120] p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-2">
            <label htmlFor="news-headline" className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('newsHeadlineLabel')}
            </label>
            <input
              id="news-headline"
              type="text"
              maxLength={400}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Paste the headline or claim summary..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="news-body" className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('newsBodyLabel')}
            </label>
            <textarea
              id="news-body"
              rows={5}
              maxLength={8000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste the forwarded post, article body, or statistics you want to verify..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 leading-relaxed"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="news-url" className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('newsUrlLabel')}
            </label>
            <input
              id="news-url"
              type="text"
              maxLength={2048}
              value={articleUrl}
              onChange={(e) => setArticleUrl(e.target.value)}
              placeholder="https://news-site.example/article"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-4 py-3 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={saveHistoryConsent}
              onChange={(e) => setSaveHistoryConsent(e.target.checked)}
              className="rounded border-slate-400 text-purple-600 focus:ring-purple-500"
            />
            <span>Save this verification to History</span>
          </label>

          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {error}
            </p>
          )}

          <div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 transition-colors whitespace-nowrap"
            >
              <Shield className="w-4 h-4" />
              <span>{t('newsScanButton')}</span>
            </button>
          </div>
        </form>
      )}

      {/* Sample Claims */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-700 dark:text-slate-300">
          Sample Claims to Verify
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SAMPLE_NEWS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setHeadline(sample.headline);
                setText(sample.text);
                setArticleUrl(sample.url);
                setError(null);
              }}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] hover:border-purple-500/60 p-4 transition-colors space-y-1.5"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-white">{sample.label}</div>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {sample.headline}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
