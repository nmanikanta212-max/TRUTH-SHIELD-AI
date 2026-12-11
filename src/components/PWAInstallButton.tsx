import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'primary' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically suppress once running as an installed standalone phone/desktop app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'primary'
            ? 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition-all whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-500/40 bg-blue-600/10 text-blue-700 dark:text-blue-300 hover:bg-blue-600/20 text-xs font-semibold transition-colors whitespace-nowrap shrink-0'
        }
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{isIOS ? 'Install on iPhone' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM on your phone"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Install AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM on Your Phone
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Runs full-screen like a native app with offline protection and Android Share-to-Scan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close installation instructions"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 list-decimal pl-5">
                <li>Open this page in <strong>Safari</strong> on your iPhone or iPad.</li>
                <li>Tap the <strong>Share</strong> icon in the bottom toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
              </ol>
            ) : (
              <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white text-xs mb-1.5">
                    Android (Chrome / Edge / Brave):
                  </p>
                  <ol className="space-y-1.5 list-decimal pl-5 text-xs sm:text-sm">
                    <li>Tap the browser menu (<strong>⋮</strong>) in the top right corner.</li>
                    <li>Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                    <li>Once installed, you can share any WhatsApp/SMS message straight to <strong>AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM</strong>!</li>
                  </ol>
                </div>
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <p className="font-semibold text-slate-900 dark:text-white text-xs mb-1.5">
                    iPhone / iPad (Safari):
                  </p>
                  <p className="text-xs sm:text-sm">
                    Tap the <strong>Share</strong> button, then tap <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
