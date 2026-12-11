import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ExternalLink,
  History,
  Link2,
  MessageSquareWarning,
  Newspaper,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import type { HistoryItem, StatusColor } from '../types';

const STATUS_TEXT: Record<StatusColor, string> = {
  GREEN: 'text-emerald-600 dark:text-emerald-400',
  YELLOW: 'text-amber-600 dark:text-amber-400',
  ORANGE: 'text-orange-600 dark:text-orange-400',
  RED: 'text-red-600 dark:text-red-400',
};

export function HistoryPage() {
  const { t, saveHistoryConsent, setSaveHistoryConsent } = useApp();

  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [risk, setRisk] = useState<string>('all');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getHistory({ category, risk, search });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load scan history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadHistory();
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, risk, search]);

  const handleDeleteOne = async (id: string) => {
    try {
      await api.deleteHistoryItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleClearAll = async () => {
    try {
      await api.clearAllHistory();
      setItems([]);
      setConfirmClearAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear history.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <History className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>{t('historyTitle')}</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t('historySubtitle')}
          </p>
        </div>

        {/* Consent Control */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] px-4 py-3 flex items-center gap-3">
          <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 select-none">
            <input
              type="checkbox"
              checked={saveHistoryConsent}
              onChange={(e) => setSaveHistoryConsent(e.target.checked)}
              className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
            />
            <span>
              {t('saveHistoryLabel')}:{' '}
              <strong className={saveHistoryConsent ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}>
                {saveHistoryConsent ? t('saveHistoryOn') : t('saveHistoryOff')}
              </strong>
            </span>
          </label>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search masked messages, URLs, categories, or summaries..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {['all', 'message', 'url', 'news'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`px-3 py-1 rounded-md text-xs font-medium capitalize whitespace-nowrap ${
                    category === c
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by risk level"
              value={risk}
              onChange={(e) => setRisk(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <option value="all">All Risk Levels</option>
              <option value="CRITICAL">Critical (85–100)</option>
              <option value="HIGH">High (60–84)</option>
              <option value="MEDIUM">Medium (30–59)</option>
              <option value="LOW">Low (0–29)</option>
            </select>

            {items.length > 0 && !confirmClearAll && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('clearAll')}</span>
              </button>
            )}
          </div>
        </div>

        {confirmClearAll && (
          <div className="rounded-xl border border-red-500/40 bg-red-50 dark:bg-red-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-medium text-red-800 dark:text-red-200">
              Permanently delete all {items.length} saved scan records?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                Confirm Delete All
              </button>
            </div>
          </div>
        )}
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* History List */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-20 rounded-xl bg-slate-200 dark:bg-slate-800/70 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-10 text-center space-y-3">
          <Shield className="w-8 h-8 mx-auto text-slate-400" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            No Saved Scans Found
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            {saveHistoryConsent
              ? 'No records match your current search or filter. Run a new scan to record it here.'
              : 'History saving is currently OFF for privacy. Turn on "Save Scan History" above before scanning if you want a searchable personal archive.'}
          </p>
          <div className="pt-2">
            <Link
              to="/scan/message"
              className="inline-flex items-center px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700"
            >
              Scan a Message
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] divide-y divide-slate-200 dark:divide-slate-800">
          {items.map((item) => {
            const TypeIcon =
              item.scan_type === 'url'
                ? Link2
                : item.scan_type === 'news'
                  ? Newspaper
                  : MessageSquareWarning;
            return (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
              >
                <div className="min-w-0 flex items-start gap-3 flex-1">
                  <TypeIcon className="w-4 h-4 mt-1 text-slate-400 shrink-0" />
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-white break-words line-clamp-2">
                      {item.masked_input}
                    </p>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span className="capitalize">{item.scan_type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.verdict.replace('_', ' ')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(item.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="text-left sm:text-right">
                    <div className={`font-mono text-base font-bold tabular-nums ${STATUS_TEXT[item.status_color]}`}>
                      {item.risk_score}/100
                    </div>
                    <div className={`text-[11px] font-semibold ${STATUS_TEXT[item.status_color]}`}>
                      {item.risk_level}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/results/${item.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteOne(item.id)}
                      aria-label={`Delete scan ${item.id}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
