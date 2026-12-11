import { Link } from 'react-router-dom';
import { ArrowRight, Cpu, Globe, Lock, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function AboutPage() {
  const { t } = useApp();

  const riskScale = [
    { range: '0 – 29', level: 'LOW', color: 'GREEN', textClass: 'text-emerald-600 dark:text-emerald-400', desc: 'No significant warning indicators found' },
    { range: '30 – 59', level: 'MEDIUM', color: 'YELLOW', textClass: 'text-amber-600 dark:text-amber-400', desc: 'Needs further verification from trusted outlets' },
    { range: '60 – 84', level: 'HIGH', color: 'ORANGE', textClass: 'text-orange-600 dark:text-orange-400', desc: 'Multiple suspicious indicators detected' },
    { range: '85 – 100', level: 'CRITICAL', color: 'RED', textClass: 'text-red-600 dark:text-red-400', desc: 'Strong evidence of malicious or fraudulent activity' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-10">
      <section className="space-y-3">
        <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
          {t('taglinePrimary')} · {t('taglineSecondary')}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance">
          {t('aboutTitle')}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
          AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM is a real-time digital safety assistant designed to help everyday users evaluate suspicious SMS messages, WhatsApp forwards, phishing URLs, and viral news claims before taking risky actions. Instead of showing an opaque score, every verdict lists concrete red flags, highlights risky phrases, and provides plain-language guidance in English and Telugu.
        </p>
      </section>

      {/* Hybrid Pipeline */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 sm:p-8 space-y-6">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          How the Hybrid Verification Engine Works
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>1. Deterministic Rule & Regex Pre-Scorer</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Every input is first evaluated against curated fraud patterns: OTP/UPI PIN requests, KYC threats, lottery hooks, chain-forward commands, brand typosquatting, suspicious TLDs, and shortened links.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Cpu className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>2. Gemini AI Contextual Reasoning</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Google Gemini analyzes tone, manipulation tactics, Hinglish/Telugu regional phrasing, and unverifiable breaking claims in strict JSON schema mode, merging with the rule pre-score. If no API key is present, the app transparently runs in clearly labeled Demo Mode.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>3. Safe Server-Side URL & Redirect Inspection</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Submitted links are never opened in your browser. The backend blocks private, loopback, and cloud metadata IPs before performing timeout-bounded HEAD redirect inspection and optional Safe Browsing / VirusTotal lookups.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Globe className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>4. Responsible AI & Privacy Standards</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM never claims an item is “100% safe” or “100% fake”, never fabricates sources or URLs, keeps scan history off by default, and masks phone numbers, emails, and account IDs before saving.
            </p>
          </div>
        </div>
      </section>

      {/* Risk Level & Status Color Legend */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 sm:p-8 space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Transparent Risk Score Calibration
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">Score Range</th>
                <th className="py-2.5 pr-4 font-semibold">Risk Level</th>
                <th className="py-2.5 pr-4 font-semibold">Status Color</th>
                <th className="py-2.5 font-semibold">Meaning</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {riskScale.map((row) => (
                <tr key={row.level}>
                  <td className="py-3 pr-4 font-mono tabular-nums text-slate-900 dark:text-white">{row.range}</td>
                  <td className={`py-3 pr-4 font-mono font-bold ${row.textClass}`}>{row.level}</td>
                  <td className={`py-3 pr-4 font-semibold ${row.textClass}`}>{row.color}</td>
                  <td className="py-3 text-slate-600 dark:text-slate-400">{row.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <Link
          to="/scan/message"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700"
        >
          <span>Try Message Scanner</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          to="/contact"
          className="text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
        >
          Send Feedback or Report a Scam
        </Link>
      </div>
    </div>
  );
}
