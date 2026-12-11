import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ExternalLink,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const LAB_IMAGE = '/src/assets/images/awareness_security_lab_1796967760002.jpg';

const SCAM_GUIDES = [
  {
    number: '01',
    title: 'OTP & Banking Credential Fraud',
    target: 'SMS · Phone Calls · Banking Apps',
    howItWorks:
      'Scammers impersonate bank staff, courier agents, or buyers on classified sites and claim they need a 6-digit OTP to "verify your refund" or "cancel a charge".',
    redFlags: [
      'Any caller or SMS requesting an OTP, CVV, ATM PIN, or NetBanking password.',
      'Claims that sharing an OTP is needed to receive money (receiving money never needs an OTP or PIN).',
    ],
    tip: 'Treat every OTP like your house key — never read it aloud or enter it on a link sent over chat.',
    testPath: '/scan/message',
  },
  {
    number: '02',
    title: 'Fake Job & Prepaid Task Scams',
    target: 'WhatsApp · Telegram · LinkedIn',
    howItWorks:
      'Fraudsters offer ₹2,000–₹8,000 daily for liking YouTube videos or reviewing hotels. They pay ₹150–₹300 initially to gain trust, then trap victims in escalating "prepaid VIP tasks".',
    redFlags: [
      'Unrealistic daily income with zero interview or qualifications.',
      'Requests for registration fees, security deposits, or "recharging a merchant wallet".',
    ],
    tip: 'Legitimate employers never ask candidates to pay money to unlock wages or tasks.',
    testPath: '/scan/message',
  },
  {
    number: '03',
    title: 'Lottery, KBC & Prize Scams',
    target: 'WhatsApp Voice Notes · SMS',
    howItWorks:
      'Messages congratulate you on winning ₹25,00,000 or a luxury car and demand immediate "tax clearance", "processing fees", or your bank OTP.',
    redFlags: [
      'You never entered an official contest yet won a massive cash prize.',
      'Pressure to act within 30 minutes and keep the win confidential.',
    ],
    tip: 'Block the number immediately and never pay upfront fees to claim an unexpected prize.',
    testPath: '/results?example=illustrative',
  },
  {
    number: '04',
    title: 'UPI Collect & KYC Suspension Fraud',
    target: 'SMS · UPI Apps · Utility Bills',
    howItWorks:
      'Fake alerts warn that your SBI/HDFC KYC, PAN, SIM card, or electricity connection will be cut tonight unless you click a link or approve a UPI Collect request.',
    redFlags: [
      'Entering a UPI PIN or scanning a QR code to "receive" a refund or cashback.',
      'Shortened links or unofficial domains (.xyz, .top) claiming to be a bank portal.',
    ],
    tip: 'Entering your UPI PIN ONLY sends money out — it is never required to receive money.',
    testPath: '/scan/message',
  },
  {
    number: '05',
    title: 'Phishing & Lookalike Brand Domains',
    target: 'Email · SMS · Social Ads',
    howItWorks:
      'Attackers register misspelled domains like amaz0n-verify.com or sbi-kyc-update.xyz that mimic official login screens to harvest passwords and card numbers.',
    redFlags: [
      'Subtle character swaps (0 instead of o, 1 instead of l), extra hyphens, or unencrypted http://.',
      'Shortened links hiding the real domain name.',
    ],
    tip: 'Inspect every unknown URL in AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM first, or type the official domain manually.',
    testPath: '/scan/url',
  },
  {
    number: '06',
    title: 'Authority & "Digital Arrest" Impersonation',
    target: 'Video Calls · IVR Calls',
    howItWorks:
      'Callers pose as Customs, TRAI, CBI, or Cyber Police claiming an illegal parcel or SIM is in your name and keep you on video call demanding "verification transfers".',
    redFlags: [
      'Threats of instant arrest over WhatsApp/Skype video unless you transfer funds to a "safe RBI account".',
      'Demands that you not disconnect the call or talk to family.',
    ],
    tip: 'Indian law enforcement NEVER conducts "digital arrests" or demands money transfers to clear cases. Hang up immediately.',
    testPath: '/scan/message',
  },
  {
    number: '07',
    title: 'Chain-Message Misinformation & Fake Schemes',
    target: 'WhatsApp Groups · Reels · Shorts',
    howItWorks:
      'Viral forwards promise miracle disease cures, free government laptops/recharges, or panic-inducing rumors about sudden bank shutdowns.',
    redFlags: [
      'Prompts like "Forward to 10 people" or "Share before it gets deleted".',
      'Vague attributions ("UNESCO declared", "a friend in the ministry") with zero primary source.',
    ],
    tip: 'Pause before forwarding. Check PIB Fact Check, official ministry portals, or AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM News Checker.',
    testPath: '/scan/news',
  },
];

export function AwarenessPage() {
  const { t } = useApp();
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="space-y-10">
      {/* Editorial Header Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-white">
        {!imgFailed ? (
          <img
            src={LAB_IMAGE}
            alt="Digital security research workstation representing citizen cyber awareness"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-50"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#0B1736] to-slate-950" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#060A14]/95 via-[#060A14]/80 to-[#060A14]/45"
        />
        <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-3">
          <p className="text-xs font-semibold text-blue-300">
            Citizen Cyber Safety Guide · English & India Context
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white text-balance">
            {t('awarenessTitle')}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {t('awarenessSubtitle')}
          </p>
        </div>
      </section>

      {/* Emergency Response Box (India: 1930 & cybercrime.gov.in) */}
      <section className="rounded-2xl border border-red-500/40 bg-red-50/80 dark:bg-red-950/30 p-6 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
              <ShieldAlert className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0" />
              <span>{t('emergencyTitle')}</span>
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {t('emergencyDesc')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="tel:1930"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Call 1930 (24×7 Helpline)</span>
            </a>
            <a
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-red-500/40 text-red-800 dark:text-red-200 bg-white/80 dark:bg-slate-950/60 hover:bg-white dark:hover:bg-slate-900 whitespace-nowrap"
            >
              <span>cybercrime.gov.in</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
          <li className="space-y-1">
            <div className="font-mono font-bold text-red-600 dark:text-red-400">Step 1</div>
            <p>Call <strong>1930</strong> immediately with the transaction UTR/reference number to request a lien freeze.</p>
          </li>
          <li className="space-y-1">
            <div className="font-mono font-bold text-red-600 dark:text-red-400">Step 2</div>
            <p>File a formal report at <strong>cybercrime.gov.in</strong> and upload screenshots of chats, numbers, and bank SMS.</p>
          </li>
          <li className="space-y-1">
            <div className="font-mono font-bold text-red-600 dark:text-red-400">Step 3</div>
            <p>Contact your bank’s official toll-free number to block compromised cards, UPI handles, or net-banking access.</p>
          </li>
          <li className="space-y-1">
            <div className="font-mono font-bold text-red-600 dark:text-red-400">Step 4</div>
            <p>Report scam phone numbers and SMS headers on DoT’s <strong>Chakshu</strong> portal (sancharsaathi.gov.in).</p>
          </li>
        </ol>
      </section>

      {/* 7 Educational Scam Guides */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {SCAM_GUIDES.map((guide) => (
          <article
            key={guide.number}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{guide.number}.</span>
                <span>{guide.target}</span>
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {guide.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {guide.howItWorks}
              </p>
              <div className="space-y-1.5 pt-1">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Key Warning Signs:</p>
                <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-400 space-y-1 leading-relaxed">
                  {guide.redFlags.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium leading-relaxed">
                Defense Tip: {guide.tip}
              </p>
              <Link
                to={guide.testPath}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <span>Test with Scanner</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
