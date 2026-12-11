import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ScanningOverlay } from '../components/ScanningOverlay';
import { useApp } from '../context/AppContext';
import { useAutoShield } from '../context/AutoShieldContext';
import { detectScanTypeFromText } from '../lib/offlineScanner';

/**
 * PWA Web Share Target handler (/share-target).
 * When installed on Android, sharing text or a link from WhatsApp, SMS, or Chrome
 * opens this route and automatically runs scam/phishing verification.
 */
export function ShareTargetPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setLastResult, saveHistoryConsent } = useApp();
  const { runAutoDetection } = useAutoShield();
  const [error, setError] = useState<string | null>(null);

  const sharedParts = [
    searchParams.get('title')?.trim(),
    searchParams.get('text')?.trim(),
    searchParams.get('url')?.trim(),
  ].filter(Boolean);

  const combined = sharedParts.join('\n').trim();
  const scanType = detectScanTypeFromText(combined || 'message');

  useEffect(() => {
    if (!combined || combined.length < 2) {
      setError('No shared message or link was received. Paste your content directly in a scanner.');
      return;
    }

    let active = true;
    runAutoDetection(combined, 'share_sheet', saveHistoryConsent)
      .then((event) => {
        if (!active) return;
        setLastResult(event.result);
        navigate('/results', { replace: true });
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to analyze shared content.');
      });

    return () => {
      active = false;
    };
  }, [combined, navigate, runAutoDetection, saveHistoryConsent, setLastResult]);

  if (error) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-8 text-center space-y-4">
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Share-to-Scan Ready
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to="/scan/message"
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700"
          >
            Open Message Scanner
          </Link>
          <Link
            to="/shield"
            className="px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            Open 24/7 Auto-Shield
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-8">
      <ScanningOverlay scanType={scanType} title="Auto-Scanning Shared Content" />
    </div>
  );
}
