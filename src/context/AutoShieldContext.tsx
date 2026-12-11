import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { api } from '../lib/api';
import { detectScanTypeFromText, maskClientPII, runOfflineLocalScan } from '../lib/offlineScanner';
import type { ScanResult } from '../types';

export interface ShieldEvent {
  id: string;
  source: 'clipboard' | 'share_sheet' | 'scheduled_intel' | 'live_test';
  masked_preview: string;
  result: ScanResult;
  detected_at: string;
}

export interface AutoShieldSettings {
  enabled: boolean;
  clipboardGuard: boolean;
  notificationsEnabled: boolean;
  offlineProtection: boolean;
  checkIntervalMinutes: 15 | 60 | 1440;
}

const SETTINGS_KEY = 'truthshield_autoshield_settings_v1';
const LOG_KEY = 'truthshield_autoshield_log_v1';

const DEFAULT_SETTINGS: AutoShieldSettings = {
  enabled: true,
  clipboardGuard: true,
  notificationsEnabled: false,
  offlineProtection: true,
  checkIntervalMinutes: 60,
};

interface AutoShieldContextValue {
  settings: AutoShieldSettings;
  updateSettings: (patch: Partial<AutoShieldSettings>) => void;
  notificationPermission: NotificationPermission | 'unsupported';
  requestNotifications: () => Promise<NotificationPermission | 'unsupported'>;
  shieldLog: ShieldEvent[];
  clearShieldLog: () => void;
  activeAlert: ShieldEvent | null;
  dismissAlert: () => void;
  lastHeartbeat: string | null;
  swReady: boolean;
  scanClipboardNow: () => Promise<{ status: 'scanned' | 'empty' | 'denied' | 'duplicate'; event?: ShieldEvent }>;
  runAutoDetection: (
    rawText: string,
    source: ShieldEvent['source'],
    saveHistoryConsent?: boolean
  ) => Promise<ShieldEvent>;
  triggerDeviceNotification: (title: string, body: string) => Promise<boolean>;
}

const AutoShieldContext = createContext<AutoShieldContextValue | null>(null);

function quickHash(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
  }
  return String(h);
}

export function AutoShieldProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AutoShieldSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AutoShieldSettings>) };
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });

  const [shieldLog, setShieldLog] = useState<ShieldEvent[]>(() => {
    try {
      const raw = localStorage.getItem(LOG_KEY);
      if (raw) return JSON.parse(raw) as ShieldEvent[];
    } catch {
      // ignore
    }
    return [];
  });

  const [activeAlert, setActiveAlert] = useState<ShieldEvent | null>(null);
  const [lastHeartbeat, setLastHeartbeat] = useState<string | null>(null);
  const [swReady, setSwReady] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const lastClipboardHashRef = useRef<string>('');
  const clipboardScanInFlightRef = useRef<boolean>(false);

  const updateSettings = useCallback((patch: Partial<AutoShieldSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const persistLog = useCallback((updater: (prev: ShieldEvent[]) => ShieldEvent[]) => {
    setShieldLog((prev) => {
      const next = updater(prev).slice(0, 20);
      try {
        localStorage.setItem(LOG_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearShieldLog = useCallback(() => {
    setShieldLog([]);
    try {
      localStorage.removeItem(LOG_KEY);
    } catch {
      // ignore
    }
  }, []);

  const dismissAlert = useCallback(() => setActiveAlert(null), []);

  // Register PWA Service Worker + attempt Periodic Background Sync when installed
  useEffect(() => {
    try {
      registerSW({
        immediate: true,
        onRegisteredSW(_url, reg) {
          setSwReady(true);
          if (reg && 'periodicSync' in reg) {
            const pSync = (reg as unknown as {
              periodicSync?: { register: (tag: string, opts: { minInterval: number }) => Promise<void> };
            }).periodicSync;
            pSync?.register('truth-shield-daily-intel', {
              minInterval: 12 * 60 * 60 * 1000,
            }).catch(() => {
              // Periodic Sync requires installed PWA permission; fail silently when unavailable
            });
          }
        },
        onOfflineReady() {
          setSwReady(true);
        },
      });
    } catch {
      // ignore SW registration failure in restricted sandboxes
    }
  }, []);

  const triggerDeviceNotification = useCallback(
    async (title: string, body: string): Promise<boolean> => {
      if (typeof window === 'undefined' || !('Notification' in window)) return false;
      if (Notification.permission !== 'granted') return false;
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && typeof reg.showNotification === 'function') {
            await reg.showNotification(title, {
              body,
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: 'truth-shield-alert',
            });
            return true;
          }
        }
        new Notification(title, { body, icon: '/pwa-192x192.png' });
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const requestNotifications = useCallback(async (): Promise<NotificationPermission | 'unsupported'> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return 'unsupported';
    }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      updateSettings({ notificationsEnabled: true });
      await triggerDeviceNotification(
        'AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM — 24/7 Alerts Active',
        'You will be alerted immediately whenever Auto-Shield detects a scam message or phishing link.'
      );
    } else {
      updateSettings({ notificationsEnabled: false });
    }
    return perm;
  }, [triggerDeviceNotification, updateSettings]);

  const runAutoDetection = useCallback(
    async (
      rawText: string,
      source: ShieldEvent['source'],
      saveHistoryConsent = false
    ): Promise<ShieldEvent> => {
      const cleaned = rawText.trim().slice(0, 6000);
      const scanType = detectScanTypeFromText(cleaned);
      let result: ScanResult;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        result = runOfflineLocalScan(cleaned, scanType);
      } else {
        try {
          if (scanType === 'url') {
            result = await api.analyzeUrl(cleaned, saveHistoryConsent);
          } else if (scanType === 'news') {
            result = await api.analyzeNews({ text: cleaned, save_to_history: saveHistoryConsent });
          } else {
            result = await api.analyzeMessage(cleaned, saveHistoryConsent);
          }
        } catch {
          result = runOfflineLocalScan(cleaned, scanType);
        }
      }

      const event: ShieldEvent = {
        id: result.id,
        source,
        masked_preview: maskClientPII(result.input_preview),
        result,
        detected_at: new Date().toISOString(),
      };

      persistLog((prev) => [event, ...prev]);

      if (result.risk_score >= 30) {
        setActiveAlert(event);
        if (settings.notificationsEnabled && notificationPermission === 'granted') {
          await triggerDeviceNotification(
            `${result.risk_level} RISK (${result.risk_score}/100) — ${result.verdict.replace('_', ' ')}`,
            `${result.summary} Open AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM for recommended action.`
          );
        }
      }

      return event;
    },
    [notificationPermission, persistLog, settings.notificationsEnabled, triggerDeviceNotification]
  );

  const scanClipboardNow = useCallback(async (): Promise<{
    status: 'scanned' | 'empty' | 'denied' | 'duplicate';
    event?: ShieldEvent;
  }> => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      return { status: 'denied' };
    }
    if (clipboardScanInFlightRef.current) {
      return { status: 'duplicate' };
    }
    clipboardScanInFlightRef.current = true;
    try {
      const clipText = (await navigator.clipboard.readText()).trim();
      if (clipText.length < 6) {
        return { status: 'empty' };
      }
      const hash = quickHash(clipText);
      if (hash === lastClipboardHashRef.current) {
        return { status: 'duplicate' };
      }
      lastClipboardHashRef.current = hash;
      const event = await runAutoDetection(clipText, 'clipboard', false);
      return { status: 'scanned', event };
    } catch {
      return { status: 'denied' };
    } finally {
      clipboardScanInFlightRef.current = false;
    }
  }, [runAutoDetection]);

  // Automatic Clipboard Guard on returning to the installed app
  useEffect(() => {
    if (!settings.enabled || !settings.clipboardGuard) return;

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void scanClipboardNow();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [scanClipboardNow, settings.clipboardGuard, settings.enabled]);

  // Scheduled 24/7 Threat Intelligence Heartbeat while app is active
  useEffect(() => {
    if (!settings.enabled) return;

    const runIntelCheck = async () => {
      try {
        if (typeof navigator !== 'undefined' && navigator.onLine) {
          await api.getThreatIntel();
        }
        setLastHeartbeat(new Date().toISOString());
      } catch {
        // offline or transient failure
      }
    };

    void runIntelCheck();
    const intervalMs = settings.checkIntervalMinutes * 60 * 1000;
    const timer = window.setInterval(() => {
      void runIntelCheck();
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [settings.checkIntervalMinutes, settings.enabled]);

  return (
    <AutoShieldContext.Provider
      value={{
        settings,
        updateSettings,
        notificationPermission,
        requestNotifications,
        shieldLog,
        clearShieldLog,
        activeAlert,
        dismissAlert,
        lastHeartbeat,
        swReady,
        scanClipboardNow,
        runAutoDetection,
        triggerDeviceNotification,
      }}
    >
      {children}
    </AutoShieldContext.Provider>
  );
}

export function useAutoShield(): AutoShieldContextValue {
  const ctx = useContext(AutoShieldContext);
  if (!ctx) throw new Error('useAutoShield must be used inside AutoShieldProvider');
  return ctx;
}
