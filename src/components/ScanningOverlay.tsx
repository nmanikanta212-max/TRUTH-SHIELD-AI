import { useEffect, useState } from 'react';
import { Check, Shield } from 'lucide-react';
import type { ScanType } from '../types';

const STEPS_BY_TYPE: Record<ScanType, string[]> = {
  message: [
    'Inspecting SMS sender ID (TRAI DLT vs personal mobile) and OTP forensics',
    'Checking embedded links against official bank/govt domains and Google',
    'Analyzing urgency cues, impersonation, and multilingual context with AI',
    'Compiling risk score, forensic checklist, and recommended action',
  ],
  url: [
    'Validating URL scheme, DNS resolution, and SSRF safety blocks',
    'Searching Google & official registries to compare against the genuine domain',
    'Inspecting HTTPS TLS certificate, lookalike spoofing, and redirect chain',
    'Cross-verifying technical & Google findings with AI Analyst',
  ],
  news: [
    'Extracting core news claim and checking clickbait/chain-forward signals',
    'Searching Google News & live fact-checkers for corroboration or debunks',
    'Evaluating publisher credibility, official portals, and article links',
    'Cross-verifying live Google News evidence with AI Fact-Checker',
  ],
};

export function ScanningOverlay({ scanType, title }: { scanType: ScanType; title: string }) {
  const steps = STEPS_BY_TYPE[scanType];
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    setActiveStep(0);
    const interval = setInterval(() => {
      setActiveStep((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 650);
    return () => clearInterval(interval);
  }, [steps.length]);

  const accentBorder =
    scanType === 'url'
      ? 'border-emerald-500/40'
      : scanType === 'news'
        ? 'border-purple-500/40'
        : 'border-blue-500/40';

  const laserColor =
    scanType === 'url'
      ? 'from-transparent via-emerald-400/70 to-transparent'
      : scanType === 'news'
        ? 'from-transparent via-purple-400/70 to-transparent'
        : 'from-transparent via-blue-400/70 to-transparent';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative overflow-hidden rounded-2xl border ${accentBorder} bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md p-6 sm:p-8`}
    >
      {/* Animated vertical scanning laser beam */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b ${laserColor} animate-scan-sweep opacity-50`}
      />

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="flex items-center justify-center w-14 h-14 rounded-xl bg-blue-600/10 dark:bg-blue-500/15 border border-blue-500/30 shrink-0">
          <Shield className="w-7 h-7 text-blue-600 dark:text-blue-400" />
        </div>
        <div className="flex-1 space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Hybrid security rules and AI verification are evaluating warning indicators.
            </p>
          </div>

          <ol className="space-y-2.5">
            {steps.map((label, idx) => {
              const completed = idx < activeStep;
              const current = idx === activeStep;
              return (
                <li key={label} className="flex items-center gap-3 text-xs sm:text-sm">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                      completed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : current
                          ? 'border-blue-500 text-blue-600 dark:text-blue-400 font-mono font-semibold'
                          : 'border-slate-300 dark:border-slate-700 text-slate-400'
                    }`}
                  >
                    {completed ? <Check className="w-3 h-3" /> : <span className="text-[10px]">{idx + 1}</span>}
                  </span>
                  <span
                    className={
                      current
                        ? 'text-slate-900 dark:text-white font-medium'
                        : completed
                          ? 'text-slate-600 dark:text-slate-400'
                          : 'text-slate-400 dark:text-slate-500'
                    }
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
