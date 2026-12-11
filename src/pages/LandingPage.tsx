import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Globe,
  Link2,
  Lock,
  MessageSquareWarning,
  Newspaper,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const HERO_IMAGE = '/src/assets/images/hero_cyber_shield_1796967755742.jpg';

export function LandingPage() {
  const { t } = useApp();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const modules = [
    {
      title: t('moduleMessageTitle'),
      description: t('moduleMessageDesc'),
      to: '/scan/message',
      icon: MessageSquareWarning,
      meta: 'SMS · WhatsApp · Telugu & English',
      borderClass: 'border-blue-500/30 hover:border-blue-500/70',
      iconClass: 'text-blue-600 dark:text-blue-400 bg-blue-600/10',
      linkClass: 'text-blue-600 dark:text-blue-400',
    },
    {
      title: t('moduleUrlTitle'),
      description: t('moduleUrlDesc'),
      to: '/scan/url',
      icon: Link2,
      meta: 'Zero-click · Redirect inspection',
      borderClass: 'border-emerald-500/30 hover:border-emerald-500/70',
      iconClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-600/10',
      linkClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      title: t('moduleNewsTitle'),
      description: t('moduleNewsDesc'),
      to: '/scan/news',
      icon: Newspaper,
      meta: 'Headlines · Fact-check pointers',
      borderClass: 'border-purple-500/30 hover:border-purple-500/70',
      iconClass: 'text-purple-600 dark:text-purple-400 bg-purple-600/10',
      linkClass: 'text-purple-600 dark:text-purple-400',
    },
  ];

  const capabilities = [
    {
      number: '01',
      title: 'Hybrid Rule + AI Verification',
      detail:
        'Deterministic cybersecurity rules score OTP requests, brand spoofing, and shorteners first; Gemini AI adds contextual reasoning and plain-language explanations.',
    },
    {
      number: '02',
      title: 'Server-Side Zero-Click URL Inspection',
      detail:
        'Suspicious links are never opened in your browser. Our server checks lookalike domains, blocks internal/private IPs, and inspects redirect hops safely.',
    },
    {
      number: '03',
      title: 'Bilingual English & Telugu Protection',
      detail:
        'Switch the entire interface between English and Telugu, dictate messages with voice input, and receive explanations in the same language as your input.',
    },
    {
      number: '04',
      title: 'Privacy by Default & PII Masking',
      detail:
        'Scan history saving is off by default. When you opt in, phone numbers, emails, and account IDs are masked automatically before storage.',
    },
  ];

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-slate-950 text-white">
        {!heroImgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Faceted crystalline sapphire cyber defense shield representing AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-right opacity-85"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#071026] via-[#0B1736] to-[#1A1040]"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#060A14]/95 via-[#060A14]/82 to-[#060A14]/35"
        />

        <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-20 max-w-2xl space-y-6">
          <p className="text-xs sm:text-sm font-medium text-blue-300 tracking-wide">
            {t('taglinePrimary')} <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span> {t('taglineSecondary')}
          </p>

          <h1
            className="font-display font-extrabold tracking-tight text-white text-balance leading-[1.08]"
            style={{ fontSize: 'clamp(2rem, 4vw, 3.35rem)' }}
          >
            {t('heroHeadline')}
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
            {t('heroSubcopy')}
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to="/scan/message"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <span>{t('heroPrimaryCta')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/shield"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium text-slate-200 border border-slate-700/80 hover:border-blue-400 hover:text-white bg-slate-900/50 backdrop-blur-sm transition-colors whitespace-nowrap shrink-0"
            >
              <span>24/7 Phone Auto-Shield</span>
            </Link>

            <Link
              to="/results?example=illustrative"
              className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-blue-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t('heroSecondaryCta')}</span>
            </Link>
          </div>

          <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              Hybrid Rule + Gemini Engine
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              Opt-In Privacy with PII Masking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-purple-400" />
              English + తెలుగు Voice & Text
            </span>
          </div>
        </div>
      </section>

      {/* Three Detection Modules (Blue / Green / Purple) */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Three Real-Time Verification Modules
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Choose the channel you want to inspect — every result explains the exact red flags found.
            </p>
          </div>
          <Link
            to="/dashboard"
            className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Open Threat Dashboard
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {modules.map(({ title, description, to, icon: Icon, meta, borderClass, iconClass, linkClass }) => (
            <Link
              key={to}
              to={to}
              className={`group rounded-2xl border ${borderClass} bg-white/85 dark:bg-[#0B1120]/85 backdrop-blur-md p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${iconClass}`}>
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{meta}</span>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>

              <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${linkClass}`}>
                <span>{t('openModule')}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Capabilities & Illustrative Example Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Built for Transparency, Speed, and Citizen Safety
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800/90 border-t border-b border-slate-200 dark:border-slate-800/90">
            {capabilities.map((cap) => (
              <div key={cap.number} className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4">
                <div className="sm:col-span-1 font-mono text-sm font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                  {cap.number}.
                </div>
                <div className="sm:col-span-11 space-y-1">
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                    {cap.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {cap.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Illustrative Example Preview Card */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              Illustrative example (not a live result)
            </span>
            <span className="font-mono tabular-nums text-red-600 dark:text-red-400 font-bold">
              96 / 100 · CRITICAL
            </span>
          </div>

          <blockquote className="rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4 text-sm font-mono text-slate-800 dark:text-slate-200 leading-relaxed">
            “Congratulations! You won ₹25,00,000. Click this link immediately and provide your bank OTP to receive your prize.”
          </blockquote>

          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <p className="font-semibold text-slate-900 dark:text-white">Detected Warning Indicators:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Unsolicited ₹25,00,000 prize claim</li>
              <li>Requests confidential bank OTP</li>
              <li>Urgent “immediately” pressure + unverified link</li>
            </ul>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              to="/results?example=illustrative"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <span>Inspect Full Example Report</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/awareness"
              className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap"
            >
              Learn Scam Patterns
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
