import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Info,
  Share2,
  Shield,
  ShieldAlert,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useApp } from '../context/AppContext';
import { useAutoShield, type AutoShieldSettings } from '../context/AutoShieldContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { StatusColor } from '../types';

const STATUS_TEXT: Record<StatusColor, string> = {
  GREEN: 'text-emerald-600 dark:text-emerald-400',
  YELLOW: 'text-amber-600 dark:text-amber-400',
  ORANGE: 'text-orange-600 dark:text-orange-400',
  RED: 'text-red-600 dark:text-red-400',
};

const TEST_THREATS = [
  {
    label: 'Simulate OTP Scam SMS',
    payload:
      'URGENT: Your bank KYC is suspended. Click http://sbi-kyc-verify.xyz immediately and enter your 6-digit OTP to avoid permanent account block.',
  },
  {
    label: 'Simulate Phishing Link',
    payload: 'http://amaz0n-verify-account.xyz/secure/login?reward=claim',
  },
  {
    label: 'Simulate Telugu Scam SMS',
    payload:
      'అత్యవసరం! మీరు ₹25,00,000 లాటరీ గెలుచుకున్నారు. వెంటనే ఈ లింక్ ఓపెన్ చేసి ఓటీపీ మరియు పిన్ నంబర్ ఇవ్వండి.',
  },
];

export function AutoShieldPage() {
  const { setLastResult, saveHistoryConsent } = useApp();
  const {
    settings,
    updateSettings,
    notificationPermission,
    requestNotifications,
    shieldLog,
    clearShieldLog,
    lastHeartbeat,
    swReady,
    scanClipboardNow,
    runAutoDetection,
    triggerDeviceNotification,
  } = useAutoShield();
  const { isInstalled } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();

  const [clipboardStatus, setClipboardStatus] = useState<string | null>(null);
  const [testingBusy, setTestingBusy] = useState(false);

  const handleClipboardCheck = async () => {
    setClipboardStatus('Checking clipboard safely...');
    const res = await scanClipboardNow();
    if (res.status === 'scanned' && res.event) {
      setClipboardStatus(
        `Scanned clipboard item: ${res.event.result.verdict.replace('_', ' ')} (${res.event.result.risk_score}/100).`
      );
    } else if (res.status === 'duplicate') {
      setClipboardStatus('Clipboard text was already scanned recently. Copy a new message or link to check.');
    } else if (res.status === 'empty') {
      setClipboardStatus('Clipboard is empty or too short to analyze.');
    } else {
      setClipboardStatus('Clipboard permission was denied by the browser. Allow clipboard access or use Share-to-Scan.');
    }
  };

  const handleSimulateThreat = async (payload: string) => {
    setTestingBusy(true);
    try {
      await runAutoDetection(payload, 'live_test', saveHistoryConsent);
    } finally {
      setTestingBusy(false);
    }
  };

  const handleTestNotification = async () => {
    if (notificationPermission !== 'granted') {
      await requestNotifications();
      return;
    }
    await triggerDeviceNotification(
      'AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM — Test Alert',
      '24/7 scam alerts are active on this device.'
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Installable Mobile PWA · Always-On Guard
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            24/7 Auto-Shield Protection
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Install AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM on your phone for everyday automatic protection: Share-to-Scan directly from WhatsApp/SMS, Clipboard Auto-Guard when switching back to the app, instant scam notifications, and offline on-device fraud detection.
          </p>
        </div>

        <div className="shrink-0">
          {isInstalled ? (
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              <span>Installed on This Device</span>
            </div>
          ) : (
            <PWAInstallButton variant="primary" />
          )}
        </div>
      </div>

      {/* Live Protection Status Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">24/7 Shield State</div>
          <div
            className={`font-display text-base font-bold ${
              settings.enabled
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {settings.enabled ? 'Active' : 'Paused'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {swReady ? 'Offline service worker ready' : 'Standard browser mode'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Connectivity Engine</div>
          <div className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            {isOnline ? (
              <>
                <Wifi className="w-4 h-4 text-blue-500" />
                <span>Online Hybrid AI</span>
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-amber-500" />
                <span>Offline Guard Active</span>
              </>
            )}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Automatic on-device fallback
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Device Alerts</div>
          <div className="font-display text-base font-bold text-slate-900 dark:text-white">
            {notificationPermission === 'granted' && settings.notificationsEnabled
              ? 'Enabled'
              : notificationPermission === 'denied'
                ? 'Blocked in Browser'
                : 'Not Enabled'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Instant warning banners & push
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-4 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Auto-Detected Events</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {shieldLog.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {lastHeartbeat
              ? `Checked ${new Date(lastHeartbeat).toLocaleTimeString()}`
              : 'Monitoring ready'}
          </div>
        </div>
      </section>

      {/* Configuration Controls + Phone Share-to-Scan Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Everyday Automatic Protection Controls
          </h2>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {/* Master Toggle */}
            <div className="py-4 first:pt-0 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  24/7 Auto-Shield Master Switch
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Keeps automatic clipboard scanning, offline local rules, and scheduled threat checks active every day whenever the app opens.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.enabled}
                onClick={() => updateSettings({ enabled: !settings.enabled })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                  settings.enabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {settings.enabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Clipboard Auto-Guard */}
            <div className="py-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Clipboard Auto-Guard (On App Return)
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Copy any suspicious SMS, WhatsApp forward, or link — the moment you switch back to AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM, it checks the copied item automatically and alerts you if risky.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.clipboardGuard}
                onClick={() => updateSettings({ clipboardGuard: !settings.clipboardGuard })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                  settings.clipboardGuard
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {settings.clipboardGuard ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Instant Device Notifications */}
            <div className="py-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Instant Scam Alert Notifications
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Send a real device notification whenever Auto-Shield detects a medium, high, or critical scam or phishing threat.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleTestNotification}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>{notificationPermission === 'granted' ? 'Test Alert' : 'Enable Alerts'}</span>
                </button>
              </div>
            </div>

            {/* Scheduled Threat Monitor Interval */}
            <div className="py-4 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Threat Feed Refresh Schedule
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  How often the app refreshes scam advisories in the background.
                </p>
              </div>
              <select
                aria-label="Threat feed refresh interval"
                value={settings.checkIntervalMinutes}
                onChange={(e) =>
                  updateSettings({
                    checkIntervalMinutes: Number(e.target.value) as AutoShieldSettings['checkIntervalMinutes'],
                  })
                }
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 shrink-0"
              >
                <option value={15}>Every 15 Minutes</option>
                <option value={60}>Every Hour</option>
                <option value={1440}>Once Daily (24h)</option>
              </select>
            </div>
          </div>

          {/* 1-Tap Clipboard Scan Action */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <button
              type="button"
              onClick={handleClipboardCheck}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Scan Copied Clipboard Now</span>
            </button>
            {clipboardStatus && (
              <p className="text-xs text-slate-600 dark:text-slate-400">{clipboardStatus}</p>
            )}
          </div>
        </section>

        {/* Android Share-to-Scan + Phone Workflow */}
        <section className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-emerald-500/30 bg-white dark:bg-[#0B1120] p-6 space-y-4">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
              <Share2 className="w-4 h-4" />
              <span>Zero-Copy Phone Workflow</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Share Directly From WhatsApp, SMS, or Chrome
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Once installed on your Android phone, AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM registers as a system <strong>Share Target</strong>:
            </p>
            <ol className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-decimal pl-5">
              <li>Long-press any suspicious WhatsApp message, SMS, or browser link.</li>
              <li>Tap <strong>Share</strong> and choose <strong>AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM</strong>.</li>
              <li>The app opens directly to automatic detection and immediately warns you if it is a scam or phishing link.</li>
            </ol>
          </div>

          {/* Live Interception Test */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-4">
            <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 text-xs font-semibold">
              <Smartphone className="w-4 h-4" />
              <span>Test Automatic Interception</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Test how 24/7 Auto-Shield intercepts a suspicious message or phishing link, logs it below, and fires an immediate threat banner and notification.
            </p>
            <div className="flex flex-col gap-2">
              {TEST_THREATS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={testingBusy}
                  onClick={() => handleSimulateThreat(item.payload)}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 bg-slate-50 dark:bg-slate-900/60 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors disabled:opacity-50"
                >
                  {testingBusy ? 'Analyzing...' : item.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Live 24/7 Detection Log */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-500" />
              <span>24/7 Auto-Shield Detection Log</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Stored locally on your device with phone numbers, emails, and IDs masked automatically.
            </p>
          </div>
          {shieldLog.length > 0 && (
            <button
              type="button"
              onClick={clearShieldLog}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Log</span>
            </button>
          )}
        </div>

        {shieldLog.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
            <Shield className="w-7 h-7 mx-auto text-slate-400" />
            <p>No automatic interceptions recorded yet. Try "Scan Copied Clipboard Now" or run an interception test above.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {shieldLog.map((entry) => (
              <div
                key={entry.id + entry.detected_at}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium text-slate-900 dark:text-white break-words line-clamp-2">
                    {entry.masked_preview}
                  </p>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                    <span className="capitalize">{entry.source.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.result.verdict.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.result.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(entry.detected_at).toLocaleTimeString()}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="text-left sm:text-right">
                    <div className={`font-mono text-sm font-bold tabular-nums ${STATUS_TEXT[entry.result.status_color]}`}>
                      {entry.result.risk_score}/100
                    </div>
                    <div className={`text-[11px] font-semibold ${STATUS_TEXT[entry.result.status_color]}`}>
                      {entry.result.risk_level}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLastResult(entry.result);
                      navigate('/results');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-500 whitespace-nowrap"
                  >
                    <span>Inspect</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Honest Platform Security Boundary Note */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 p-4 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
        <p>
          <strong className="text-slate-800 dark:text-slate-200">Mobile OS Privacy Boundary:</strong>{' '}
          As an installed Progressive Web App (PWA), AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM protects you 24/7 via offline on-device scanning, Android Share-to-Scan from WhatsApp/SMS, Clipboard Auto-Guard when returning to the app, and device threat notifications. For privacy, Android and iOS do not allow web apps to silently read private SMS inboxes or WhatsApp notifications in the background—fully silent SMS/notification interception requires a dedicated native Android/iOS companion app with OS-level notification-listener permission.
        </p>
      </section>
    </div>
  );
}
