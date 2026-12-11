import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Globe,
  Info,
  RotateCcw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { HighlightedText } from '../components/HighlightedText';
import { RiskGauge } from '../components/RiskGauge';
import { ILLUSTRATIVE_EXAMPLE_RESULT, useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { exportScanResultPdf } from '../lib/pdfExport';
import type { EvidenceTier, ScanResult, StatusColor } from '../types';

const STATUS_BORDER: Record<StatusColor, string> = {
  GREEN: 'border-emerald-500/40',
  YELLOW: 'border-amber-500/40',
  ORANGE: 'border-orange-500/40',
  RED: 'border-red-500/45',
};

const STATUS_TEXT: Record<StatusColor, string> = {
  GREEN: 'text-emerald-700 dark:text-emerald-400',
  YELLOW: 'text-amber-700 dark:text-amber-400',
  ORANGE: 'text-orange-700 dark:text-orange-400',
  RED: 'text-red-700 dark:text-red-400',
};

const EVIDENCE_LABEL: Record<EvidenceTier, string> = {
  CONFIRMED_MALICIOUS: 'Strong / Confirmed Malicious Evidence',
  SUSPICIOUS_INDICATORS: 'Multiple Suspicious Indicators',
  UNVERIFIED_CLAIM: 'Unverified Claim — Needs Trusted Verification',
  NO_SIGNIFICANT_INDICATORS: 'No Significant Warning Indicators Found',
};

function safeExternalUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

export function ResultPage() {
  const { id } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const isIllustrativeQuery = searchParams.get('example') === 'illustrative';
  const navigate = useNavigate();
  const { t, lastResult } = useApp();

  const [result, setResult] = useState<ScanResult | null>(() => {
    if (isIllustrativeQuery) return ILLUSTRATIVE_EXAMPLE_RESULT;
    if (!id && lastResult) return lastResult;
    return null;
  });
  const [loading, setLoading] = useState(Boolean(id && !isIllustrativeQuery));
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    if (isIllustrativeQuery) {
      setResult(ILLUSTRATIVE_EXAMPLE_RESULT);
      setLoading(false);
      setError(null);
      return;
    }
    if (id) {
      let active = true;
      setLoading(true);
      setError(null);
      api
        .getScanById(id)
        .then((data) => {
          if (active) setResult(data);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : 'Scan record not found.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }
    setError(null);
    setResult(lastResult);
    setLoading(false);
  }, [id, isIllustrativeQuery, lastResult]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-5 animate-pulse">
        <div className="h-8 w-56 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-56 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-8 text-center space-y-4">
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          {error || 'No verification result loaded yet'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Run a message, URL, or news scan, or explore our illustrative example to see a full breakdown.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/scan/message"
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700"
          >
            Scan a Message
          </Link>
          <Link
            to="/results?example=illustrative"
            className="px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500"
          >
            View Illustrative Example
          </Link>
        </div>
      </div>
    );
  }

  const buildShareText = () =>
    [
      `AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM — Verification Report`,
      `Verdict: ${result.verdict.replace('_', ' ')} (${result.risk_score}/100 · ${result.risk_level} RISK)`,
      `Category: ${result.category}`,
      `Summary: ${result.summary}`,
      `Recommended Action: ${result.recommended_action}`,
      `Note: AI-assisted risk assessment, not guaranteed. Verify via official channels.`,
    ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setShareNote('Clipboard access blocked by browser.');
    }
  };

  const handleShare = async () => {
    const shareText = buildShareText();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM Verification Report',
          text: shareText,
        });
        return;
      } catch {
        // user cancelled or unavailable, fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setShareNote('Shareable WhatsApp/text summary copied to clipboard.');
      setTimeout(() => setShareNote(null), 3500);
    } catch {
      setShareNote('Copy the summary above to share via WhatsApp or SMS.');
    }
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(buildShareText())}`;
  const scannerPath =
    result.scan_type === 'url'
      ? '/scan/url'
      : result.scan_type === 'news'
        ? '/scan/news'
        : '/scan/message';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Illustrative / Demo Banner */}
      {result.is_illustrative && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200"
        >
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <p className="font-medium">{t('illustrativeBanner')}</p>
        </div>
      )}

      {result.demo_mode && !result.is_illustrative && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">Demo mode – not live verification</p>
            {result.demo_reason && <p className="text-xs opacity-90 mt-0.5">{result.demo_reason}</p>}
          </div>
        </div>
      )}

      {/* Primary Score & Verdict Header Card */}
      <section
        className={`rounded-2xl border ${STATUS_BORDER[result.status_color]} bg-white dark:bg-[#0B1120] p-6 sm:p-8`}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex flex-col items-center">
            <RiskGauge
              score={result.risk_score}
              riskLevel={result.risk_level}
              statusColor={result.status_color}
            />
            <p className={`mt-2 text-xs font-semibold text-center ${STATUS_TEXT[result.status_color]}`}>
              Status: {result.status_color} · {result.status_description}
            </p>
          </div>

          <div className="md:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="capitalize font-medium text-slate-700 dark:text-slate-300">
                {result.scan_type} Scan
              </span>
              <span aria-hidden="true">·</span>
              <span>{result.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Confidence: {result.confidence}%</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Rules {result.rule_score}
                {result.ai_score !== null ? ` / AI ${result.ai_score}` : ' (Rule Engine)'}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {result.status_color === 'GREEN' ? (
                <ShieldCheck className={`w-6 h-6 shrink-0 ${STATUS_TEXT[result.status_color]}`} />
              ) : (
                <ShieldAlert className={`w-6 h-6 shrink-0 ${STATUS_TEXT[result.status_color]}`} />
              )}
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {result.verdict.replace('_', ' ')}
              </h1>
            </div>

            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Assessment Tier: <span className={STATUS_TEXT[result.status_color]}>{EVIDENCE_LABEL[result.evidence_tier]}</span>
            </p>

            <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
              {result.summary}
            </p>

            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {result.explanation}
            </p>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-500 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t('copied') : t('copyResult')}</span>
          </button>

          <button
            type="button"
            onClick={() => exportScanResultPdf(result)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-500 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('downloadPdf')}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-500 transition-colors whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{t('shareResult')}</span>
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>WhatsApp Text</span>
          </a>

          <button
            type="button"
            onClick={() =>
              navigate('/contact?tab=report', {
                state: {
                  reportContent: result.original_input,
                  reportType: result.scan_type,
                },
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-red-500/40 text-red-700 dark:text-red-400 hover:bg-red-500/10 transition-colors whitespace-nowrap"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>{t('reportContent')}</span>
          </button>

          <Link
            to={scannerPath}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('scanAnother')}</span>
          </Link>
        </div>

        {shareNote && (
          <p className="mt-3 text-xs text-blue-600 dark:text-blue-400 font-medium">{shareNote}</p>
        )}
      </section>

      {/* Recommended Action + Why Flagged */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {t('whyFlagged')}
          </h2>
          {result.red_flags.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No high-risk red flags were matched in this input. Stay cautious if you do not personally know the sender.
            </p>
          ) : (
            <ul className="space-y-3">
              {result.red_flags.map((flag, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-sm text-slate-800 dark:text-slate-200 leading-relaxed"
                >
                  <span className="font-mono text-xs font-bold text-red-600 dark:text-red-400 mt-0.5 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span>{flag}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/25 p-6 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t('recommendedAction')}
            </h2>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {result.recommended_action}
            </p>
          </div>
          <div className="pt-4 border-t border-blue-200/70 dark:border-blue-800/60 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              Lost money or shared an OTP in India?
            </p>
            <p>
              Call <span className="font-mono font-bold text-slate-900 dark:text-white">1930</span> immediately and file a complaint at{' '}
              <a
                href="https://cybercrime.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
              >
                cybercrime.gov.in
              </a>
              .
            </p>
          </div>
        </section>
      </div>

      {/* Analyzed Input with Suspicious Keyword Highlights */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {t('highlightedInput')}
          </h2>
          {result.scan_type === 'url' && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              Displayed as plain non-clickable text for your safety
            </span>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4">
          <HighlightedText text={result.original_input} terms={result.highlighted_terms} />
        </div>
      </section>

      {/* Live Google Search, Google News & Official-Link Verification Card */}
      {result.web_verification &&
        (result.web_verification.link_authenticity !== 'NOT_APPLICABLE' ||
          (result.web_verification.news_verification_verdict &&
            result.web_verification.news_verification_verdict !== 'NOT_APPLICABLE')) && (() => {
          const wv = result.web_verification;
          const isNewsFocus =
            result.scan_type === 'news' &&
            wv.news_verification_verdict &&
            wv.news_verification_verdict !== 'NOT_APPLICABLE';

          const isPositive = isNewsFocus
            ? wv.news_verification_verdict === 'CORROBORATED_BY_NEWS'
            : wv.link_authenticity === 'OFFICIAL_VERIFIED';
          const isNegative = isNewsFocus
            ? wv.news_verification_verdict === 'DEBUNKED_OR_DISPUTED'
            : wv.link_authenticity === 'FAKE_OR_SPOOFED';

          const borderClass = isPositive
            ? 'border-emerald-500/40'
            : isNegative
              ? 'border-red-500/45'
              : 'border-amber-500/40';

          const badgeClass = isPositive
            ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10'
            : isNegative
              ? 'border-red-500/40 text-red-700 dark:text-red-400 bg-red-500/10'
              : 'border-amber-500/40 text-amber-700 dark:text-amber-400 bg-amber-500/10';

          const headingText = isNewsFocus
            ? wv.news_verification_verdict === 'CORROBORATED_BY_NEWS'
              ? 'CORROBORATED — Found on Trusted Google News Outlets'
              : wv.news_verification_verdict === 'DEBUNKED_OR_DISPUTED'
                ? 'FAKE / DISPUTED — Contradicted by Google News & Fact-Checks'
                : 'UNVERIFIED — No Corroborating Reports on Trusted Google News'
            : wv.link_authenticity === 'OFFICIAL_VERIFIED'
              ? 'REAL — Verified Official Website Link'
              : wv.link_authenticity === 'FAKE_OR_SPOOFED'
                ? 'FAKE / SPOOFED — Does Not Match Official Website'
                : 'UNVERIFIED — Requires Caution';

          const badgeText = isNewsFocus
            ? wv.news_verification_verdict === 'CORROBORATED_BY_NEWS'
              ? 'GOOGLE NEWS CORROBORATED'
              : wv.news_verification_verdict === 'DEBUNKED_OR_DISPUTED'
                ? 'GOOGLE FACT-CHECK DISPUTED'
                : 'NOT IN TRUSTED NEWS'
            : wv.link_authenticity === 'OFFICIAL_VERIFIED'
              ? 'OFFICIAL MATCH'
              : wv.link_authenticity === 'FAKE_OR_SPOOFED'
                ? 'FAKE / UNOFFICIAL'
                : 'UNVERIFIED';

          const googleSearchHref = wv.google_search_url ? safeExternalUrl(wv.google_search_url) : null;
          const googleNewsHref = wv.google_news_url ? safeExternalUrl(wv.google_news_url) : null;

          return (
            <section className={`rounded-2xl border p-6 space-y-4 bg-white dark:bg-[#0B1120] ${borderClass}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                    <Globe className="w-4 h-4" />
                    <span>
                      {wv.live_search_engine ||
                        (wv.grounded_via_live_search
                          ? 'Live Google Search, Google News & Official Link Verification'
                          : 'Official Domain Registry Verification')}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {headingText}
                  </h2>
                </div>

                <span className={`font-mono text-xs font-bold px-2.5 py-1 rounded-md border ${badgeClass}`}>
                  {badgeText}
                </span>
              </div>

              {/* News Search Metrics Strip */}
              {wv.search_query && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4 text-xs">
                  <div className="sm:col-span-2 space-y-1">
                    <div className="text-slate-500 dark:text-slate-400">Live Google Query Executed</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white break-words">
                      &ldquo;{wv.search_query}&rdquo;
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-slate-500 dark:text-slate-400">Google News / Trusted</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {wv.google_news_hits ?? 0} article(s) · {wv.trusted_outlet_hits ?? 0} trusted
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-slate-500 dark:text-slate-400">Fact-Check / Clarification</div>
                    <div className="font-mono font-semibold text-purple-700 dark:text-purple-400 tabular-nums">
                      {wv.fact_check_hits ?? 0} hit(s)
                    </div>
                  </div>
                </div>
              )}

              {/* Official Domain Comparison Strip (for URLs & Messages/Articles with links) */}
              {(wv.submitted_domain || wv.official_domain || wv.claimed_entity) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4 text-xs">
                  <div className="space-y-1">
                    <div className="text-slate-500 dark:text-slate-400">Organization / Brand</div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {wv.claimed_entity ?? 'Not specified'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-slate-500 dark:text-slate-400">Submitted Domain</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white break-all">
                      {wv.submitted_domain ?? 'No link in input'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-slate-500 dark:text-slate-400">Verified Official Domain</div>
                    <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 break-all">
                      {wv.official_domain ?? 'No official domain matched'}
                    </div>
                  </div>
                </div>
              )}

              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {wv.summary}
              </p>

              {/* Live Google News & Web Sources List */}
              {wv.sources.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Live Google News, Fact-Check & Official Sources ({wv.sources.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {wv.sources.map((src, idx) => {
                      const href = safeExternalUrl(src.url);
                      if (!href) return null;
                      return (
                        <a
                          key={idx}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-blue-500 transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              {src.publisher && (
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {src.publisher}
                                </span>
                              )}
                              {src.published_at && (
                                <span className="text-slate-500 dark:text-slate-400">
                                  · {src.published_at}
                                </span>
                              )}
                              {src.is_fact_check && (
                                <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                                  FACT CHECK
                                </span>
                              )}
                              {!src.is_fact_check && src.is_trusted_outlet && (
                                <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                  TRUSTED
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-medium text-blue-700 dark:text-blue-400 line-clamp-2 leading-snug">
                              {src.title}
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Direct Verify on Google Buttons */}
              {(googleSearchHref || googleNewsHref) && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
                  {googleSearchHref && (
                    <a
                      href={googleSearchHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-500/20 transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Verify Directly on Google Search</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {googleNewsHref && (
                    <a
                      href={googleNewsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300 hover:bg-purple-500/20 transition-colors"
                    >
                      <span>Open Live Coverage on Google News</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </section>
          );
        })()}

      {/* Bank OTP & SMS Server Forensic Breakdown Card */}
      {result.otp_forensics && result.otp_forensics.is_otp_or_bank_message && (
        <section
          className={`rounded-2xl border p-6 space-y-5 bg-white dark:bg-[#0B1120] ${
            result.otp_forensics.authenticity_verdict === 'LIKELY_OFFICIAL_BANK_OTP'
              ? 'border-emerald-500/40'
              : result.otp_forensics.authenticity_verdict === 'FAKE_SPAM_NOT_OFFICIAL_BANK'
                ? 'border-red-500/45'
                : 'border-amber-500/40'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                <Building2 className="w-4 h-4" />
                <span>Direct Bank Server OTP Forensic Inspection</span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {result.otp_forensics.authenticity_verdict === 'LIKELY_OFFICIAL_BANK_OTP'
                  ? 'TRUE — Matches Official Direct Bank OTP Standards'
                  : result.otp_forensics.authenticity_verdict === 'FAKE_SPAM_NOT_OFFICIAL_BANK'
                    ? 'FALSE / SPAM — Not Generated by Official Bank Server'
                    : 'UNVERIFIED — Confirm Official Bank Sender Header'}
              </h2>
            </div>

            <span
              className={`font-mono text-xs font-bold px-2.5 py-1 rounded-md border ${
                result.otp_forensics.authenticity_verdict === 'LIKELY_OFFICIAL_BANK_OTP'
                  ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10'
                  : result.otp_forensics.authenticity_verdict === 'FAKE_SPAM_NOT_OFFICIAL_BANK'
                    ? 'border-red-500/40 text-red-700 dark:text-red-400 bg-red-500/10'
                    : 'border-amber-500/40 text-amber-700 dark:text-amber-400 bg-amber-500/10'
              }`}
            >
              {result.otp_forensics.authenticity_verdict === 'LIKELY_OFFICIAL_BANK_OTP'
                ? 'OFFICIAL BANK FORMAT'
                : result.otp_forensics.authenticity_verdict === 'FAKE_SPAM_NOT_OFFICIAL_BANK'
                  ? 'FAKE / SPAM'
                  : 'VERIFY SENDER'}
            </span>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {result.otp_forensics.summary}
          </p>

          {/* Bank Metadata Reference Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4 text-xs">
            <div className="space-y-1">
              <div className="text-slate-500 dark:text-slate-400">Bank / Institution Referenced</div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {result.otp_forensics.claimed_bank ?? 'Generic Banking / OTP SMS'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-slate-500 dark:text-slate-400">Sender ID Checked</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-white">
                {result.otp_forensics.sender_id_checked ?? 'Not provided (text-only audit)'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-slate-500 dark:text-slate-400">Official TRAI DLT Headers</div>
              <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                {result.otp_forensics.official_dlt_headers.length > 0
                  ? result.otp_forensics.official_dlt_headers.slice(0, 4).join(', ')
                  : '6-letter Bank DLT Code'}
              </div>
            </div>
          </div>

          {/* Microscopic Every-Detail Checklist */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Detailed Forensic Check Breakdown ({result.otp_forensics.detail_checks.length} Checks)
            </h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              {result.otp_forensics.detail_checks.map((chk, idx) => (
                <div key={idx} className="p-3.5 flex items-start gap-3 bg-white dark:bg-[#0B1120]">
                  {chk.status === 'PASS' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : chk.status === 'FAIL' ? (
                    <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 space-y-0.5 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">{chk.label}</span>
                      <span
                        className={`font-mono font-bold ${
                          chk.status === 'PASS'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : chk.status === 'FAIL'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {chk.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {chk.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {result.otp_forensics.verification_boundary_note}
          </p>
        </section>
      )}

      {/* Server-Side URL Technical Report (if present) */}
      {result.url_report && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {t('technicalUrlDetails')}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
            <div className="space-y-1">
              <div className="text-slate-500 dark:text-slate-400">Hostname</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-white break-all">
                {result.url_report.hostname}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-slate-500 dark:text-slate-400">HTTPS Encryption</div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {result.url_report.uses_https ? 'Yes (HTTPS)' : 'No (Unencrypted HTTP)'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-slate-500 dark:text-slate-400">TLS Certificate</div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {result.url_report.tls_valid === true
                  ? `Valid${result.url_report.tls_issuer ? ` (${result.url_report.tls_issuer})` : ''}`
                  : result.url_report.tls_valid === false
                    ? 'Invalid / None'
                    : 'Not inspected'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-slate-500 dark:text-slate-400">DNS Status</div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {result.url_report.dns_resolved === false ? 'Unresolved' : 'Resolved'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-slate-500 dark:text-slate-400">Lookalike Brand</div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {result.url_report.lookalike_brand ?? 'None detected'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-slate-500 dark:text-slate-400">Shortener / TLD</div>
              <div className="font-mono font-semibold text-slate-900 dark:text-white">
                {result.url_report.is_shortener ? 'Shortener' : 'Direct'} · .{result.url_report.tld}
              </div>
            </div>
          </div>

          {result.url_report.redirect_chain.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Safe Server-Side Redirect Chain ({result.url_report.redirect_chain.length} hop(s))
              </h3>
              <ol className="space-y-1.5 text-xs font-mono text-slate-600 dark:text-slate-400">
                {result.url_report.redirect_chain.map((hop, idx) => (
                  <li key={idx} className="break-all">
                    <span className="font-semibold text-slate-900 dark:text-slate-200">
                      [{hop.status}]
                    </span>{' '}
                    {hop.url}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {result.url_report.redirect_blocked_reason && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Inspection note: {result.url_report.redirect_blocked_reason}
            </p>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Reputation Database Checks
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {result.url_report.reputation_checks.map((rep) => (
                <div
                  key={rep.provider}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-slate-900 dark:text-white">{rep.provider}</span>
                    <span
                      className={
                        rep.status === 'flagged'
                          ? 'text-red-600 dark:text-red-400'
                          : rep.status === 'clean'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {rep.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">{rep.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Evidence & Verification Links */}
      {result.evidence_links.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {t('evidenceLinks')}
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {result.evidence_links.map((link, idx) => {
              const href = safeExternalUrl(link.url);
              if (!href) return null;
              return (
                <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{link.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {link.source}
                      {link.rating ? ` · Rating: ${link.rating}` : ''}
                    </p>
                  </div>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>Open Verification Portal</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Explicit Uncertainty & AI Disclaimer */}
      <footer className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 p-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        <strong className="text-slate-800 dark:text-slate-200">Uncertainty & Limitation Notice:</strong>{' '}
        {result.disclaimer}
      </footer>
    </div>
  );
}
