import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Link2,
  MessageSquareWarning,
  Newspaper,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ScanningOverlay } from '../components/ScanningOverlay';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import type { DashboardStats, ScanType, StatusColor, ThreatIntelResponse } from '../types';

function formatTimeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

const STATUS_STYLE: Record<StatusColor, string> = {
  GREEN: 'text-emerald-600 dark:text-emerald-400',
  YELLOW: 'text-amber-600 dark:text-amber-400',
  ORANGE: 'text-orange-600 dark:text-orange-400',
  RED: 'text-red-600 dark:text-red-400',
};

export function DashboardPage() {
  const { t, saveHistoryConsent, setLastResult, theme } = useApp();
  const navigate = useNavigate();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [intel, setIntel] = useState<ThreatIntelResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quickInput, setQuickInput] = useState('');
  const [quickMode, setQuickMode] = useState<ScanType>('message');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.getStats(), api.getThreatIntel()])
      .then(([s, ti]) => {
        if (!active) return;
        setStats(s);
        setIntel(ti);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard stats.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleQuickInputChange = (val: string) => {
    setQuickInput(val);
    if (/^https?:\/\/\S+$/i.test(val.trim())) {
      setQuickMode('url');
    }
  };

  const handleQuickScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (trimmed.length < 3) {
      setScanError('Enter a message, URL, or news claim to scan.');
      return;
    }
    setScanError(null);
    setScanning(true);
    try {
      let result;
      if (quickMode === 'url') {
        result = await api.analyzeUrl(trimmed, saveHistoryConsent);
      } else if (quickMode === 'news') {
        result = await api.analyzeNews({ text: trimmed, save_to_history: saveHistoryConsent });
      } else {
        result = await api.analyzeMessage(trimmed, saveHistoryConsent);
      }
      setLastResult(result);
      navigate('/results');
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Scan failed.');
      setScanning(false);
    }
  };

  const donutData = stats
    ? [
        { name: 'Low Risk (Green)', value: stats.distribution.no_significant_indicators, color: '#16A34A' },
        { name: 'Needs Review (Yellow)', value: stats.distribution.needs_review, color: '#CA8A04' },
        { name: 'High / Critical Risk', value: stats.distribution.high_risk, color: '#DC2626' },
      ]
    : [];

  const totalDonut = donutData.reduce((sum, item) => sum + item.value, 0);
  const gridStroke = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tickFill = theme === 'dark' ? '#94A3B8' : '#475569';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('dashboardWelcome')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {t('dashboardSubtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            to="/scan/message"
            className="px-3 py-2 rounded-lg border border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 font-medium whitespace-nowrap"
          >
            {t('moduleMessageTitle')}
          </Link>
          <Link
            to="/scan/url"
            className="px-3 py-2 rounded-lg border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 font-medium whitespace-nowrap"
          >
            {t('moduleUrlTitle')}
          </Link>
          <Link
            to="/scan/news"
            className="px-3 py-2 rounded-lg border border-purple-500/40 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10 font-medium whitespace-nowrap"
          >
            {t('moduleNewsTitle')}
          </Link>
        </div>
      </div>

      {/* Quick Scan Box */}
      {scanning ? (
        <ScanningOverlay scanType={quickMode} title={t('scanningTitle')} />
      ) : (
        <form
          onSubmit={handleQuickScan}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t('quickScanTitle')}</span>
            </h2>
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {(['message', 'url', 'news'] as ScanType[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setQuickMode(mode)}
                  className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    quickMode === mode
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={quickInput}
              onChange={(e) => handleQuickInputChange(e.target.value)}
              placeholder={t('quickScanPlaceholder')}
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-5 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2"
            >
              <span>{t('quickScanBtn')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {scanError && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {scanError}
            </p>
          )}
        </form>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* 4 KPI Stat Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading
          ? Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-5 animate-pulse space-y-3"
              >
                <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-8 w-16 rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            ))
          : [
              {
                label: t('statTotalScans'),
                value: stats?.total_scans ?? 0,
                icon: ShieldCheck,
                tone: 'text-blue-600 dark:text-blue-400',
              },
              {
                label: t('statSuspicious'),
                value: stats?.suspicious_count ?? 0,
                icon: AlertTriangle,
                tone: 'text-amber-600 dark:text-amber-400',
              },
              {
                label: t('statMaliciousUrls'),
                value: stats?.malicious_urls ?? 0,
                icon: AlertOctagon,
                tone: 'text-emerald-600 dark:text-emerald-400',
              },
              {
                label: t('statFakeNews'),
                value: stats?.fake_news_claims ?? 0,
                icon: Newspaper,
                tone: 'text-purple-600 dark:text-purple-400',
              },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {card.label}
                  </span>
                  <card.icon className={`w-4 h-4 ${card.tone}`} aria-hidden="true" />
                </div>
                <p className="font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {card.value}
                </p>
              </div>
            ))}
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Donut Chart */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-5 sm:p-6 flex flex-col">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
            {t('chartDistribution')}
          </h2>
          {loading ? (
            <div className="h-64 rounded-xl bg-slate-100 dark:bg-slate-900 animate-pulse" />
          ) : totalDonut === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center px-4 text-sm text-slate-500 dark:text-slate-400 gap-3">
              <p>Run your first message, URL, or news scan to populate risk distribution charts.</p>
              <Link
                to="/scan/message"
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700"
              >
                Run First Scan
              </Link>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#334155' : '#CBD5E1',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 7-Day Activity Line Chart */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-5 sm:p-6 flex flex-col">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
            {t('chartActivity')}
          </h2>
          {loading ? (
            <div className="h-64 rounded-xl bg-slate-100 dark:bg-slate-900 animate-pulse" />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats?.activity_series ?? []} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="date" tick={{ fill: tickFill, fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: tickFill, fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#334155' : '#CBD5E1',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="total" name="Total Scans" stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="high_risk" name="High Risk" stroke="#DC2626" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="safe" name="Low Risk" stroke="#16A34A" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Recent Scans + Threat Intelligence Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Saved Scans */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t('recentScans')}
            </h2>
            <Link to="/history" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              View All History
            </Link>
          </div>

          {!stats || stats.recent_scans.length === 0 ? (
            <div className="py-10 text-center space-y-3 text-sm text-slate-500 dark:text-slate-400">
              <p>{t('noRecentScans')}</p>
              <Link
                to="/results?example=illustrative"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <span>Open Illustrative Example Report</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {stats.recent_scans.map((item) => {
                const TypeIcon =
                  item.scan_type === 'url'
                    ? Link2
                    : item.scan_type === 'news'
                      ? Newspaper
                      : MessageSquareWarning;
                return (
                  <Link
                    key={item.id}
                    to={`/results/${item.id}`}
                    className="py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-900/50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 flex items-start gap-3">
                      <TypeIcon className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.masked_input}
                        </p>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="capitalize">{item.scan_type}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatTimeAgo(item.created_at)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`font-mono text-sm font-bold tabular-nums ${STATUS_STYLE[item.status_color]}`}>
                        {item.risk_score}/100
                      </span>
                      <div className={`text-[11px] font-semibold ${STATUS_STYLE[item.status_color]}`}>
                        {item.risk_level}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Threat Intelligence Panel (clearly labeled live vs demo advisories) */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span>Threat Intelligence Advisories</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {intel?.is_demo_data
                  ? 'Demo advisory feed (configure threat-intel API keys for live external feeds)'
                  : 'Live external reputation feeds active'}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {(intel?.items ?? []).map((item) => (
              <div key={item.id} className="py-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    {item.category} · {item.region}
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      item.severity === 'CRITICAL'
                        ? 'text-red-600 dark:text-red-400'
                        : item.severity === 'HIGH'
                          ? 'text-orange-600 dark:text-orange-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {item.severity}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
