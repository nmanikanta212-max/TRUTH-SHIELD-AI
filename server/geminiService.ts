import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import { z } from 'zod';
import {
  analyzeBankOtpForensics,
  detectClaimedEntityFromText,
  extractUrlsFromText,
  matchHostnameToOfficialEntity,
  OFFICIAL_ENTITY_REGISTRY,
} from './forensics.ts';
import { runLiveGoogleSearchLookup, type LiveGoogleLookupResult } from './googleSearch.ts';
import { analyzeTextRules, mapRiskLevel, mapStatusColor } from './ruleEngine.ts';
import { analyzeUrlSafety, queryFactCheckApi } from './urlAnalyzer.ts';
import type {
  EvidenceLink,
  EvidenceTier,
  OtpForensicReport,
  ScanResult,
  ScanType,
  UrlTechnicalReport,
  Verdict,
  WebVerificationReport,
  WebVerificationSource,
} from './types.ts';

// Exact verbatim system prompt specified by TRUTH SHIELD AI
const GEMINI_SYSTEM_PROMPT = `You are an expert Cybersecurity Analyst and Fact-Checker powering a real-time Scam & Fake News Detection tool. Analyze the user-provided text, link, or news claim and determine if it is a Scam, Fake News/Misinformation, Suspicious/Unverified, or Likely Safe.

Red flags: (1) urgency & emotional manipulation – artificial deadlines, fear tactics, greed; (2) suspicious links & spoofing – shorteners, misspelled domains, unofficial domains claiming to be banks/govt/brands; (3) sensitive requests – OTPs, passwords, bank details, UPI PINs, KYC updates, upfront fees; (4) fake-news indicators – sensational headlines, no credible sources, manipulated statistics, chain-message patterns; (5) language & tone – poor grammar, unnatural phrasing, generic greetings.

Respond ONLY with valid JSON, no markdown:
{
  "verdict": "SCAM" | "FAKE_NEWS" | "SUSPICIOUS" | "LIKELY_SAFE",
  "risk_score": <integer 0-100>,
  "category": "<e.g. Phishing, Financial Fraud, Health Misinformation, Political Rumor, Legitimate>",
  "summary": "<1-sentence verdict>",
  "red_flags": ["<specific flag found in the text>", "..."],
  "explanation": "<2-3 simple sentences on WHY>",
  "recommended_action": "<1 clear actionable step>"
}
Rules: unverifiable recent breaking news -> SUSPICIOUS and say it needs verification from trusted outlets. Support multilingual input (Hinglish, Telugu, other regional languages) and reply in the SAME language as the input, keeping JSON keys in English. Never fabricate facts or URLs. Benign input (e.g. "Hey, are we meeting at 5?") -> LIKELY_SAFE, low score, empty red_flags.`;

const GeminiOutputSchema = z.object({
  verdict: z.enum(['SCAM', 'FAKE_NEWS', 'SUSPICIOUS', 'LIKELY_SAFE']),
  risk_score: z.number().int().min(0).max(100),
  category: z.string().min(1).max(120),
  summary: z.string().min(1).max(400),
  red_flags: z.array(z.string().max(300)).max(12),
  explanation: z.string().min(1).max(1200),
  recommended_action: z.string().min(1).max(500),
});

type GeminiOutput = z.infer<typeof GeminiOutputSchema>;

const AI_DISCLAIMER =
  'AI-assisted forensic & live web-search risk assessment — not an absolute guarantee. Automated checks inspect domains, TLS certificates, TRAI DLT OTP headers, and public web sources, and cannot access private bank servers directly. Always verify high-stakes actions through official bank apps or portals.';

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
const FAST_FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function getActiveGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (
    configured &&
    /^gemini-[a-z0-9.-]+$/i.test(configured) &&
    !DEPRECATED_MODELS.has(configured.toLowerCase())
  ) {
    return configured;
  }
  return DEFAULT_GEMINI_MODEL;
}

export function hasConfiguredGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length >= 15);
}

function getGeminiClient(): GoogleGenAI | null {
  if (!hasConfiguredGeminiKey()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

async function callGeminiWithRetry(userPrompt: string): Promise<{
  output: GeminiOutput | null;
  fallbackReason?: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      output: null,
      fallbackReason: 'GEMINI_API_KEY not configured — running rule-based engine in Demo Mode.',
    };
  }

  let activeModel = getActiveGeminiModel();
  let lastError = 'Gemini returned invalid JSON.';

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: activeModel,
          contents: attempt === 0 ? userPrompt : `${userPrompt}\n\nReturn ONLY strict valid JSON matching the schema.`,
          config: {
            systemInstruction: GEMINI_SYSTEM_PROMPT,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                verdict: {
                  type: Type.STRING,
                  enum: ['SCAM', 'FAKE_NEWS', 'SUSPICIOUS', 'LIKELY_SAFE'],
                },
                risk_score: { type: Type.INTEGER },
                category: { type: Type.STRING },
                summary: { type: Type.STRING },
                red_flags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                explanation: { type: Type.STRING },
                recommended_action: { type: Type.STRING },
              },
              required: [
                'verdict',
                'risk_score',
                'category',
                'summary',
                'red_flags',
                'explanation',
                'recommended_action',
              ],
            },
          },
        }),
        5000,
        `Gemini(${activeModel})`
      );

      const rawText = response.text ?? '';
      const cleaned = stripCodeFences(rawText);
      const parsedJson = JSON.parse(cleaned);
      const validated = GeminiOutputSchema.safeParse(parsedJson);
      if (validated.success) {
        return { output: validated.data };
      }
      lastError = 'Gemini response failed schema validation.';
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Gemini request failed.';
      if (/403|401|API_KEY_INVALID|PERMISSION_DENIED/i.test(lastError)) {
        break;
      }
      // Fast automatic failover to gemini-3.5-flash-lite on 503/high-demand/timeout/404/429
      if (activeModel !== FAST_FALLBACK_GEMINI_MODEL) {
        activeModel = FAST_FALLBACK_GEMINI_MODEL;
        continue;
      }
    }
  }

  return {
    output: null,
    fallbackReason: `Live AI unavailable (${lastError.slice(0, 100)}) — fell back to rule-based engine.`,
  };
}

/**
 * Lightweight live RDAP domain registry lookup (no API key required) to confirm
 * whether a domain is publicly registered and retrieve its registration year.
 */
async function lookupLiveRdapInfo(hostname: string): Promise<{
  registered: boolean;
  registeredSince: string | null;
  rdapUrl: string | null;
} | null> {
  const labels = hostname.toLowerCase().replace(/^www\./, '').split('.').filter(Boolean);
  if (labels.length < 2) return null;
  const registrable =
    labels.length >= 3 && ['co', 'gov', 'org', 'ac', 'bank', 'net'].includes(labels[labels.length - 2])
      ? labels.slice(-3).join('.')
      : labels.slice(-2).join('.');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const rdapUrl = `https://rdap.org/domain/${encodeURIComponent(registrable)}`;
    const res = await fetch(rdapUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/rdap+json, application/json' },
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { registered: false, registeredSince: null, rdapUrl: null };
    }
    const data = (await res.json()) as {
      events?: Array<{ eventAction?: string; eventDate?: string }>;
    };
    const regEvent = data.events?.find((e) => e.eventAction === 'registration');
    const regDate = regEvent?.eventDate ? regEvent.eventDate.slice(0, 10) : null;
    return { registered: true, registeredSince: regDate, rdapUrl };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

/**
 * Live Google Search, Google News, Fact-Check, RDAP & Official Registry Verification.
 * Runs FIRST before the AI Analyst scores the news claim or link so every verdict is
 * grounded in live Google News coverage, fact-check articles, and official domain checks.
 */
async function runLiveWebVerification(params: {
  scanType: ScanType;
  input: string;
  headline?: string;
  submittedHostname: string | null;
  urlReport?: UrlTechnicalReport;
  claimedEntityName: string | null;
  officialDomainsFromRegistry: string[];
}): Promise<{
  report?: WebVerificationReport;
  googleLookup?: LiveGoogleLookupResult;
}> {
  const {
    scanType,
    input,
    headline,
    submittedHostname,
    urlReport,
    claimedEntityName,
    officialDomainsFromRegistry,
  } = params;

  const registryOfficialMatch = submittedHostname
    ? matchHostnameToOfficialEntity(submittedHostname)
    : null;

  let baselineStatus: WebVerificationReport['link_authenticity'] = 'NOT_APPLICABLE';
  let baselineOfficialDomain: string | null = officialDomainsFromRegistry[0] ?? null;
  let baselineMatches: boolean | null = null;
  let baselineEntity: string | null =
    registryOfficialMatch?.entity.name ?? urlReport?.lookalike_brand ?? claimedEntityName ?? null;
  let baselineSummary = '';
  const fallbackSources: WebVerificationSource[] = [];

  if (submittedHostname) {
    if (registryOfficialMatch?.isOfficial) {
      baselineStatus = 'OFFICIAL_VERIFIED';
      baselineOfficialDomain = registryOfficialMatch.entity.officialDomains[0];
      baselineMatches = true;
      baselineSummary = `${submittedHostname} matches the verified official website domain for ${registryOfficialMatch.entity.name} (${registryOfficialMatch.entity.officialDomains.join(', ')}).`;
      fallbackSources.push({
        title: `${registryOfficialMatch.entity.name} — Verified Official Portal`,
        url: `https://${registryOfficialMatch.entity.officialDomains[0]}`,
        publisher: registryOfficialMatch.entity.name,
        is_trusted_outlet: true,
      });
    } else if (urlReport?.lookalike_brand) {
      baselineStatus = 'FAKE_OR_SPOOFED';
      baselineMatches = false;
      baselineSummary = `${submittedHostname} appears to impersonate ${urlReport.lookalike_brand} and does NOT match its official website${baselineOfficialDomain ? ` (${baselineOfficialDomain})` : ''}.`;
      if (baselineOfficialDomain) {
        fallbackSources.push({
          title: `${baselineEntity || 'Official'} — Genuine Official Website`,
          url: `https://${baselineOfficialDomain}`,
          publisher: baselineEntity || 'Official Portal',
          is_trusted_outlet: true,
        });
      }
    } else if (
      claimedEntityName &&
      officialDomainsFromRegistry.length > 0 &&
      !officialDomainsFromRegistry.some(
        (d) => submittedHostname === d || submittedHostname.endsWith(`.${d}`)
      )
    ) {
      baselineStatus = 'FAKE_OR_SPOOFED';
      baselineMatches = false;
      baselineSummary = `${submittedHostname} does NOT match ${claimedEntityName}'s official domain (${officialDomainsFromRegistry.join(', ')}).`;
      fallbackSources.push({
        title: `${claimedEntityName} — Genuine Official Website`,
        url: `https://${officialDomainsFromRegistry[0]}`,
        publisher: claimedEntityName,
        is_trusted_outlet: true,
      });
    } else if (urlReport && (urlReport.is_ip_host || urlReport.is_shortener || urlReport.suspicious_tld)) {
      baselineStatus = 'SUSPICIOUS_UNVERIFIED';
      baselineMatches = false;
      baselineSummary = `${submittedHostname} uses high-risk structural traits (shortener, raw IP, or suspicious TLD) and is not a verified official domain.`;
    } else {
      baselineStatus = 'SUSPICIOUS_UNVERIFIED';
      baselineSummary = `Evaluated ${submittedHostname} via Google search, DNS, TLS certificate, and domain registry checks.`;
    }
  } else if (scanType === 'news' || claimedEntityName) {
    baselineStatus = scanType === 'news' ? 'NOT_APPLICABLE' : 'SUSPICIOUS_UNVERIFIED';
    baselineSummary = claimedEntityName
      ? `Checked Google News and official sources regarding ${claimedEntityName}.`
      : 'Checked Google News and fact-checking feeds for this claim.';
    if (baselineOfficialDomain && claimedEntityName) {
      fallbackSources.push({
        title: `${claimedEntityName} — Official Portal`,
        url: `https://${baselineOfficialDomain}`,
        publisher: claimedEntityName,
        is_trusted_outlet: true,
      });
    }
  } else {
    return {};
  }

  const ai = getGeminiClient();

  // Execute live Google News + Fact-Check search, live RDAP, and optional Gemini Google Search Grounding in parallel
  const googleLookupPromise = runLiveGoogleSearchLookup({
    scanType,
    text: input,
    headline,
    submittedHostname,
    claimedEntityName: baselineEntity,
  });

  const rdapPromise =
    submittedHostname && !urlReport?.is_ip_host
      ? lookupLiveRdapInfo(submittedHostname)
      : Promise.resolve(null);

  const searchPrompt =
    scanType === 'url' || submittedHostname
      ? `Use Google Search to verify whether the domain "${submittedHostname}" (from input: "${input.slice(0, 350)}") is an authentic official website or a fake/phishing/lookalike website.
Identify:
1. Which organization, bank, government portal, or brand (if any) this link belongs to or tries to imitate.
2. That organization's genuine OFFICIAL website domain from live web search.
3. Whether "${submittedHostname}" matches the official domain (REAL / OFFICIAL vs FAKE / SPOOFED vs UNVERIFIED).
Reply concisely in 2-3 plain sentences with clear facts. Never fabricate URLs. On the final line output exactly:
VERDICT_TAG: OFFICIAL_VERIFIED | FAKE_OR_SPOOFED | SUSPICIOUS_UNVERIFIED
OFFICIAL_DOMAIN: <exact official domain like onlinesbi.sbi or none>
ENTITY: <organization name or none>`
      : `Use Google Search to verify this ${scanType === 'news' ? 'news claim' : 'message'} and identify any official website or official bank/government notice relevant to it:
"${input.slice(0, 450)}"
Reply concisely in 2-3 plain sentences stating what official sources or reputable outlets confirm or debunk. Never fabricate facts or URLs. On the final line output exactly:
VERDICT_TAG: OFFICIAL_VERIFIED | FAKE_OR_SPOOFED | SUSPICIOUS_UNVERIFIED
OFFICIAL_DOMAIN: <official domain if applicable or none>
ENTITY: <organization/bank name if applicable or none>`;

  const geminiSearchPromise = ai
    ? withTimeout(
        ai.models.generateContent({
          model: getActiveGeminiModel(),
          contents: searchPrompt,
          config: {
            tools: [{ googleSearch: {} }],
          },
        }),
        4500,
        'LiveWebSearch'
      ).catch(() => null)
    : Promise.resolve(null);

  const [googleLookup, rdap, geminiSearchResponse] = await Promise.all([
    googleLookupPromise,
    rdapPromise,
    geminiSearchPromise,
  ]);

  const sources: WebVerificationSource[] = [];
  const seenUrls = new Set<string>();
  const pushSource = (src: WebVerificationSource) => {
    if (src.url && /^https?:\/\//i.test(src.url) && !seenUrls.has(src.url)) {
      seenUrls.add(src.url);
      sources.push(src);
    }
  };

  let finalStatus = baselineStatus;
  let foundDomain = baselineOfficialDomain;
  let foundEntity = baselineEntity;
  let groundedSummary = '';
  let usedGeminiSearchGrounding = false;

  if (geminiSearchResponse) {
    usedGeminiSearchGrounding = true;
    const rawText = (geminiSearchResponse.text ?? '').trim();
    const chunks = geminiSearchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    for (const chunk of chunks) {
      const uri = chunk?.web?.uri;
      const title = chunk?.web?.title;
      if (uri && /^https?:\/\//i.test(uri)) {
        pushSource({
          title: title?.trim() || new URL(uri).hostname,
          url: uri,
          publisher: 'Google Search Grounding',
          is_trusted_outlet: true,
        });
      }
    }

    const tagMatch = rawText.match(/VERDICT_TAG:\s*(OFFICIAL_VERIFIED|FAKE_OR_SPOOFED|SUSPICIOUS_UNVERIFIED)/i);
    const domainMatch = rawText.match(/OFFICIAL_DOMAIN:\s*([a-z0-9.-]+\.[a-z]{2,}|none)/i);
    const entityMatch = rawText.match(/ENTITY:\s*(.+)/i);

    groundedSummary = rawText
      .replace(/VERDICT_TAG:.*$/gim, '')
      .replace(/OFFICIAL_DOMAIN:.*$/gim, '')
      .replace(/ENTITY:.*$/gim, '')
      .replace(/\*\*/g, '')
      .trim();

    if (tagMatch?.[1] && scanType !== 'news') {
      finalStatus = tagMatch[1].toUpperCase() as WebVerificationReport['link_authenticity'];
    }
    if (domainMatch?.[1] && domainMatch[1].toLowerCase() !== 'none') {
      foundDomain = domainMatch[1].toLowerCase().replace(/^www\./, '');
    }
    if (entityMatch?.[1] && entityMatch[1].trim().toLowerCase() !== 'none') {
      foundEntity = entityMatch[1].trim().slice(0, 80);
    }
  }

  // Merge live Google News & Fact-Check articles
  for (const art of googleLookup.articles) {
    pushSource({
      title: art.title,
      url: art.url,
      publisher: art.publisher,
      published_at: art.published_at,
      is_fact_check: art.is_fact_check,
      is_trusted_outlet: art.is_trusted_outlet,
    });
  }

  // Include verified official portal links when applicable
  for (const s of fallbackSources) {
    pushSource(s);
  }

  // Guardrails: never let search downgrade a confirmed fake/spoofed domain or upgrade shorteners/IPs
  if (baselineStatus === 'FAKE_OR_SPOOFED') {
    finalStatus = 'FAKE_OR_SPOOFED';
  } else if (urlReport && (urlReport.is_ip_host || urlReport.is_shortener || urlReport.suspicious_tld)) {
    if (finalStatus === 'OFFICIAL_VERIFIED') finalStatus = 'SUSPICIOUS_UNVERIFIED';
  } else if (registryOfficialMatch?.isOfficial) {
    finalStatus = 'OFFICIAL_VERIFIED';
  }

  let domainMatches = baselineMatches;
  if (submittedHostname && foundDomain) {
    domainMatches =
      submittedHostname === foundDomain || submittedHostname.endsWith(`.${foundDomain}`);
    if (!domainMatches && finalStatus === 'OFFICIAL_VERIFIED') {
      finalStatus = 'FAKE_OR_SPOOFED';
    }
  }

  // Build crisp, transparent live verification summary
  const summaryParts: string[] = [];
  if (groundedSummary) {
    summaryParts.push(groundedSummary);
  } else if (scanType === 'news') {
    const topPubs = Array.from(
      new Set(googleLookup.articles.filter((a) => a.is_trusted_outlet || a.is_fact_check).map((a) => a.publisher))
    ).slice(0, 3);
    if (googleLookup.newsVerdict === 'DEBUNKED_OR_DISPUTED') {
      summaryParts.push(
        `Live Google News & fact-check search found ${googleLookup.factCheckHits || googleLookup.debunkSignals} clarifying/debunking report(s)${topPubs.length ? ` (including ${topPubs.join(', ')})` : ''} contradicting or flagging this claim.`
      );
    } else if (googleLookup.newsVerdict === 'CORROBORATED_BY_NEWS') {
      summaryParts.push(
        `Live Google News search found ${googleLookup.corroboratingTrustedHits} corroborating report(s) from recognized outlets${topPubs.length ? ` (${topPubs.join(', ')})` : ''} covering this story.`
      );
    } else {
      summaryParts.push(
        googleLookup.articles.length > 0
          ? `Live Google News search returned ${googleLookup.articles.length} related item(s), but none from trusted mainstream outlets directly confirm this exact claim.`
          : 'Live Google News & fact-check search returned zero corroborating reports from trusted mainstream news outlets for this claim.'
      );
    }
    if (submittedHostname) {
      summaryParts.push(baselineSummary);
    }
  } else {
    summaryParts.push(baselineSummary);
    if (googleLookup.articles.length > 0) {
      summaryParts.push(
        `Live Google News search also returned ${googleLookup.articles.length} recent web coverage/advisory article(s) related to ${foundEntity || submittedHostname}.`
      );
    }
  }

  if (urlReport?.tls_valid === true && urlReport.tls_issuer) {
    summaryParts.push(`Live HTTPS TLS certificate verified (issued by ${urlReport.tls_issuer}).`);
  } else if (urlReport?.uses_https === false) {
    summaryParts.push('Site lacks HTTPS encryption.');
  }
  if (rdap?.registered && rdap.registeredSince) {
    summaryParts.push(`Public RDAP domain registry active since ${rdap.registeredSince}.`);
  } else if (rdap && !rdap.registered && submittedHostname && !registryOfficialMatch?.isOfficial) {
    summaryParts.push('Domain was not found in public RDAP registry records.');
  }

  const engineLabels: string[] = [];
  if (usedGeminiSearchGrounding) engineLabels.push('Google Search Grounding');
  engineLabels.push('Google News & Fact-Check Live Search');
  if (submittedHostname) engineLabels.push('DNS/TLS/RDAP');

  const report: WebVerificationReport = {
    link_authenticity: finalStatus,
    news_verification_verdict: googleLookup.newsVerdict,
    claimed_entity: foundEntity,
    official_domain: foundDomain,
    submitted_domain: submittedHostname,
    domain_matches_official: domainMatches,
    search_query: googleLookup.searchQuery,
    google_search_url: googleLookup.googleSearchUrl,
    google_news_url: googleLookup.googleNewsUrl,
    google_news_hits: googleLookup.articles.length,
    fact_check_hits: googleLookup.factCheckHits,
    trusted_outlet_hits: googleLookup.trustedOutletHits,
    live_search_engine: engineLabels.join(' + '),
    summary: summaryParts.filter(Boolean).join(' '),
    sources: sources.slice(0, 7),
    grounded_via_live_search: Boolean(
      usedGeminiSearchGrounding ||
        googleLookup.articles.length > 0 ||
        rdap?.registered ||
        urlReport?.tls_valid === true ||
        scanType === 'news'
    ),
  };

  return { report, googleLookup };
}

function deriveEvidenceTier(
  score: number,
  verdict: Verdict,
  confirmedMalicious: boolean
): EvidenceTier {
  if (confirmedMalicious || score >= 85) return 'CONFIRMED_MALICIOUS';
  if (score >= 60 || verdict === 'SCAM' || verdict === 'FAKE_NEWS') return 'SUSPICIOUS_INDICATORS';
  if (score >= 30 || verdict === 'SUSPICIOUS') return 'UNVERIFIED_CLAIM';
  return 'NO_SIGNIFICANT_INDICATORS';
}

function buildVerificationLinks(scanType: ScanType, extraLinks: EvidenceLink[]): EvidenceLink[] {
  const curated: EvidenceLink[] = [...extraLinks];
  if (scanType === 'news') {
    curated.push(
      {
        title: 'PIB Fact Check (Official India Govt Verification)',
        source: 'Press Information Bureau',
        url: 'https://factcheck.pib.gov.in/',
      },
      {
        title: 'Google Fact Check Explorer',
        source: 'Google Fact Check Tools',
        url: 'https://toolbox.google.com/factcheck/explorer',
      }
    );
  } else {
    curated.push(
      {
        title: 'National Cyber Crime Reporting Portal (India — Helpline 1930)',
        source: 'Ministry of Home Affairs',
        url: 'https://cybercrime.gov.in/',
      },
      {
        title: 'Chakshu — Report Suspected Fraud Communications',
        source: 'Department of Telecommunications',
        url: 'https://sancharsaathi.gov.in/sfc/',
      }
    );
  }
  return curated;
}

export async function runHybridAnalysis(params: {
  scanType: ScanType;
  input: string;
  headline?: string;
  articleUrl?: string;
  senderId?: string;
}): Promise<ScanResult> {
  const id = crypto.randomUUID();
  const created_at = new Date().toISOString();
  const { scanType, input, headline, articleUrl, senderId } = params;

  let ruleScore = 0;
  let ruleVerdict: Verdict = 'LIKELY_SAFE';
  let ruleCategory = 'General';
  let ruleFlags: string[] = [];
  let highlightedTerms: string[] = [];
  let ruleSummary = '';
  let ruleExplanation = '';
  let ruleAction = '';
  let urlReport: UrlTechnicalReport | undefined;
  let otpForensics: OtpForensicReport | undefined;
  let forensicRiskFloor = 0;
  let forensicRiskCap: number | null = null;
  let confirmedMalicious = false;
  let extraEvidenceLinks: EvidenceLink[] = [];
  let promptForGemini = '';
  let submittedHostname: string | null = null;
  let claimedEntityName: string | null = null;
  let officialDomainsFromRegistry: string[] = [];

  if (scanType === 'url') {
    const urlRes = await analyzeUrlSafety(input);
    ruleScore = urlRes.score;
    ruleFlags = urlRes.redFlags;
    highlightedTerms = urlRes.highlightedTerms;
    ruleCategory = urlRes.category;
    confirmedMalicious = urlRes.confirmedMalicious;
    urlReport = urlRes.technicalReport;
    submittedHostname = urlReport.hostname.replace(/^www\./, '');
    claimedEntityName =
      urlReport.official_domain_match?.entity ?? urlReport.lookalike_brand ?? null;
    if (urlReport.official_domain_match?.official_domains?.length) {
      officialDomainsFromRegistry = urlReport.official_domain_match.official_domains;
    } else if (urlReport.lookalike_brand) {
      const matchedProfile = OFFICIAL_ENTITY_REGISTRY.find(
        (e) => e.name.toLowerCase() === urlReport!.lookalike_brand!.toLowerCase()
      );
      officialDomainsFromRegistry = matchedProfile?.officialDomains ?? [];
    }

    ruleVerdict =
      ruleScore >= 60 ? 'SCAM' : ruleScore >= 30 ? 'SUSPICIOUS' : 'LIKELY_SAFE';
    ruleSummary =
      ruleScore >= 60
        ? 'High-risk phishing or spoofing indicators were detected in this URL.'
        : ruleScore >= 30
          ? 'This URL shows suspicious traits and needs verification before opening.'
          : urlReport.official_domain_match?.is_official
            ? `Verified official website domain for ${urlReport.official_domain_match.entity}.`
            : 'No significant phishing or spoofing indicators were found in this URL structure.';
    ruleExplanation =
      ruleFlags.length > 0
        ? `Server-side inspection identified ${ruleFlags.length} technical warning indicator(s), including host/domain characteristics and redirect behavior. Do not enter credentials or payment details on unverified domains.`
        : 'The link uses HTTPS, passes domain/TLS checks, and does not match known typosquatting, shortener, or suspicious TLD heuristics.';
    ruleAction =
      ruleScore >= 30
        ? 'Do not open this link or enter any personal details; navigate manually to the official website instead.'
        : 'Confirm the address bar shows the exact official domain and HTTPS lock before signing in.';

    promptForGemini = `Analyze this URL for phishing, brand spoofing, malware distribution, or safety.
URL: ${urlReport.normalized_url}
Server-side technical findings:
- Uses HTTPS: ${urlReport.uses_https}
- TLS Certificate Valid: ${urlReport.tls_valid ?? 'Unknown'} (Issuer: ${urlReport.tls_issuer ?? 'Unknown'})
- DNS Resolved: ${urlReport.dns_resolved ?? 'Unknown'}
- Hostname: ${urlReport.hostname}
- Official Registry Match: ${urlReport.official_domain_match ? `${urlReport.official_domain_match.entity} (OFFICIAL)` : 'Not in built-in official list'}
- Raw IP Host: ${urlReport.is_ip_host}
- URL Shortener: ${urlReport.is_shortener}
- Suspicious TLD (.${urlReport.tld}): ${urlReport.suspicious_tld}
- Possible Lookalike Brand: ${urlReport.lookalike_brand ?? 'None detected'}
- Redirect Hops: ${urlReport.redirect_chain.map((h) => `${h.status} -> ${h.url}`).join(' | ') || 'None'}
- Reputation Checks: ${urlReport.reputation_checks.map((r) => `${r.provider}: ${r.status} (${r.detail})`).join('; ')}
- Rule Pre-Score: ${ruleScore}/100`;
  } else {
    const combinedText = headline ? `${headline}\n\n${input}`.trim() : input.trim();
    const ruleRes = analyzeTextRules(combinedText, scanType);
    ruleScore = ruleRes.rule_score;
    ruleVerdict = ruleRes.verdict;
    ruleCategory = ruleRes.category;
    ruleFlags = [...ruleRes.red_flags];
    highlightedTerms = [...ruleRes.highlighted_terms];
    ruleSummary = ruleRes.summary;
    ruleExplanation = ruleRes.explanation;
    ruleAction = ruleRes.recommended_action;

    const claimedEntity = detectClaimedEntityFromText(combinedText);
    if (claimedEntity) {
      claimedEntityName = claimedEntity.name;
      officialDomainsFromRegistry = claimedEntity.officialDomains;
    }

    // Run microscopic Bank OTP & SMS Server Forensics on message scans
    if (scanType === 'message') {
      const otpRes = analyzeBankOtpForensics(combinedText, senderId);
      if (otpRes.report.is_otp_or_bank_message) {
        otpForensics = otpRes.report;
        forensicRiskFloor = otpRes.forensicRiskFloor;
        forensicRiskCap = otpRes.forensicRiskCap;
        if (otpRes.extraFlags.length > 0) {
          ruleFlags.unshift(...otpRes.extraFlags);
        }
        if (forensicRiskFloor > ruleScore) {
          ruleScore = forensicRiskFloor;
          if (ruleScore >= 60) ruleVerdict = 'SCAM';
        }
        if (forensicRiskCap !== null && otpRes.extraFlags.length === 0) {
          ruleScore = Math.min(ruleScore, forensicRiskCap);
          ruleVerdict = 'LIKELY_SAFE';
          ruleCategory = `Official Bank OTP Format (${otpRes.report.claimed_bank || 'Transactional SMS'})`;
          ruleSummary = otpRes.report.summary;
          ruleExplanation =
            'Every forensic check matched standard bank transactional OTP structure: no unofficial links, no request to share the OTP, no personal callback numbers, and no KYC/freeze threats.';
          ruleAction =
            'Only enter this OTP on the official banking app/website if you personally initiated this login or transaction, and never read it aloud to anyone.';
          ruleFlags = [];
        }
      }

      // Inspect first embedded URL server-side if present inside the message
      const embeddedUrls = extractUrlsFromText(combinedText);
      if (embeddedUrls.length > 0) {
        try {
          const urlRes = await analyzeUrlSafety(embeddedUrls[0]);
          urlReport = urlRes.technicalReport;
          submittedHostname = urlReport.hostname.replace(/^www\./, '');
          if (urlRes.score >= 55) {
            ruleScore = Math.min(99, Math.max(ruleScore, urlRes.score));
            ruleVerdict = 'SCAM';
            ruleFlags.push(...urlRes.redFlags.map((f) => `Embedded link: ${f}`));
            highlightedTerms.push(...urlRes.highlightedTerms);
          }
        } catch {
          // ignore malformed embedded URL
        }
      }
    }

    if (scanType === 'news') {
      const factQuery = headline || input.slice(0, 180);
      extraEvidenceLinks = await queryFactCheckApi(factQuery);
      if (articleUrl && articleUrl.trim().length > 0) {
        try {
          const urlRes = await analyzeUrlSafety(articleUrl);
          urlReport = urlRes.technicalReport;
          submittedHostname = urlReport.hostname.replace(/^www\./, '');
          if (urlRes.score >= 50) {
            ruleScore = Math.min(98, Math.max(ruleScore, Math.round((ruleScore + urlRes.score) / 2) + 10));
            ruleFlags.push(...urlRes.redFlags.map((f) => `Article link: ${f}`));
          }
        } catch {
          // ignore invalid optional article url
        }
      }
    }

    promptForGemini = `Content type: ${scanType === 'news' ? 'News headline / claim / article' : 'Direct message / SMS / WhatsApp / Email'}
${senderId ? `SMS Sender ID provided by user: ${senderId}` : ''}
${otpForensics ? `Bank OTP Forensic Verdict: ${otpForensics.authenticity_verdict} (${otpForensics.summary})` : ''}
Rule pre-scorer score: ${ruleScore}/100
Rule flags detected: ${ruleFlags.length > 0 ? ruleFlags.join(' | ') : 'None'}
${articleUrl ? `Associated article URL: ${articleUrl}` : ''}
User content to analyze:
"""
${combinedText}
"""`;
  }

  // Stage 2 (FIRST): Search Google News, Google Fact-Checks & Official Web Registry BEFORE AI verdict
  const { report: webVerification, googleLookup } = await runLiveWebVerification({
    scanType,
    input: headline ? `${headline} — ${input}` : input,
    headline,
    submittedHostname,
    urlReport,
    claimedEntityName,
    officialDomainsFromRegistry,
  });

  // Inject real live Google News & official domain verification findings directly into the AI prompt
  const liveGoogleContextBlock = [
    googleLookup?.summaryForPrompt ? `\nLIVE GOOGLE NEWS & FACT-CHECK SEARCH RESULTS (retrieved right now):\n${googleLookup.summaryForPrompt}` : '',
    webVerification
      ? `\nLIVE OFFICIAL LINK & WEB VERIFICATION:\n- Link Authenticity: ${webVerification.link_authenticity}\n- News Verification Signal: ${webVerification.news_verification_verdict ?? 'NOT_APPLICABLE'}\n- Claimed Entity: ${webVerification.claimed_entity ?? 'None'}\n- Verified Official Domain: ${webVerification.official_domain ?? 'Unknown'}\n- Summary: ${webVerification.summary}`
      : '',
    scanType === 'news'
      ? `\nCRITICAL FACT-CHECKING INSTRUCTION: Base your judgment strictly on the user's news claim AND the live Google News / fact-check articles retrieved above. If live Google News clarifications/fact-checks contradict or debunk the claim, classify as FAKE_NEWS (high risk_score 75-96) and cite the exact outlet(s) retrieved above. If multiple trusted mainstream outlets above directly report and corroborate the exact claim with no contradiction, classify as LIKELY_SAFE (low risk_score 8-22) and name the corroborating outlet(s) above. If no trusted Google News article corroborates a sensational claim, classify as SUSPICIOUS or FAKE_NEWS (if chain-message/hoax patterns exist). NEVER invent sources or URLs.`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const enrichedPromptForGemini = `${promptForGemini}\n${liveGoogleContextBlock}`.trim();

  // Stage 3: Run Gemini Structured Analysis informed by the live Google search findings
  const geminiRes = await callGeminiWithRetry(enrichedPromptForGemini);

  const { output: aiOutput, fallbackReason } = geminiRes;
  const demoMode = !aiOutput;

  // Add live Google News & web verification sources into evidence links
  if (webVerification?.sources.length) {
    for (const src of webVerification.sources) {
      extraEvidenceLinks.push({
        title: src.title,
        source: src.publisher
          ? `${src.publisher}${src.published_at ? ` · ${src.published_at}` : ''}`
          : 'Live Google Verification',
        url: src.url,
        rating: src.is_fact_check ? 'Fact-Check / Clarification' : src.is_trusted_outlet ? 'Trusted News' : undefined,
      });
    }
  }

  // Hybrid Merge: Rules + Forensics + Live Google News/Search + Gemini
  let finalScore = ruleScore;
  let finalVerdict = ruleVerdict;
  let finalCategory = ruleCategory;
  let finalSummary = ruleSummary;
  let finalExplanation = ruleExplanation;
  let finalAction = ruleAction;
  let finalRedFlags = [...ruleFlags];
  let confidence = demoMode ? 76 : 91;

  // Apply deterministic Google News verification adjustments when in demo/fallback mode too
  if (scanType === 'news' && webVerification) {
    if (webVerification.news_verification_verdict === 'DEBUNKED_OR_DISPUTED') {
      finalScore = Math.max(finalScore, 78);
      finalVerdict = 'FAKE_NEWS';
      finalRedFlags.unshift(
        'Live Google News & fact-check search surfaced clarifying/debunking coverage that disputes this claim.'
      );
    } else if (
      webVerification.news_verification_verdict === 'CORROBORATED_BY_NEWS' &&
      ruleFlags.length === 0
    ) {
      finalScore = Math.min(finalScore, 14);
      finalVerdict = 'LIKELY_SAFE';
      finalCategory = 'Corroborated News Report';
      finalSummary = webVerification.summary;
    } else if (
      webVerification.news_verification_verdict === 'UNVERIFIED_NOT_IN_NEWS' &&
      finalScore < 35
    ) {
      finalScore = Math.max(finalScore, 38);
      finalVerdict = 'SUSPICIOUS';
      finalRedFlags.push(
        'No corroborating articles found across trusted mainstream outlets on live Google News.'
      );
    }
  }

  if (aiOutput) {
    const blended = Math.round(aiOutput.risk_score * 0.65 + ruleScore * 0.35);
    finalScore = confirmedMalicious
      ? Math.max(blended, 90)
      : ruleScore >= 75 && aiOutput.risk_score < 40
        ? Math.max(blended, 62)
        : blended;

    if (aiOutput.verdict === 'LIKELY_SAFE' && aiOutput.risk_score <= 20 && ruleFlags.length === 0) {
      finalScore = Math.min(aiOutput.risk_score, 18);
    }

    // News live Google corroboration / debunking alignment
    if (scanType === 'news' && webVerification) {
      if (
        webVerification.news_verification_verdict === 'CORROBORATED_BY_NEWS' &&
        aiOutput.verdict === 'LIKELY_SAFE' &&
        ruleFlags.length === 0
      ) {
        finalScore = Math.min(aiOutput.risk_score, 16);
      } else if (
        webVerification.news_verification_verdict === 'DEBUNKED_OR_DISPUTED' &&
        (aiOutput.verdict === 'FAKE_NEWS' || aiOutput.risk_score >= 60)
      ) {
        finalScore = Math.max(finalScore, 80);
      } else if (
        webVerification.news_verification_verdict === 'UNVERIFIED_NOT_IN_NEWS' &&
        aiOutput.verdict === 'SUSPICIOUS'
      ) {
        finalScore = Math.max(finalScore, 42);
      }
    }

    // Respect hard forensic OTP floors & genuine-official caps
    if (forensicRiskFloor > 0) {
      finalScore = Math.max(finalScore, forensicRiskFloor);
    }
    if (forensicRiskCap !== null && ruleFlags.length === 0 && aiOutput.risk_score <= 35) {
      finalScore = Math.min(finalScore, forensicRiskCap);
    }

    // Respect live web verification when a submitted link fails official-domain match
    if (webVerification?.link_authenticity === 'FAKE_OR_SPOOFED') {
      finalScore = Math.max(finalScore, 84);
      finalRedFlags.unshift(
        `Live web verification: "${webVerification.submitted_domain}" does not match the official website${webVerification.official_domain ? ` (${webVerification.official_domain})` : ''} of ${webVerification.claimed_entity || 'the claimed organization'}.`
      );
    } else if (
      scanType === 'url' &&
      webVerification?.link_authenticity === 'OFFICIAL_VERIFIED' &&
      ruleFlags.length === 0 &&
      !confirmedMalicious
    ) {
      finalScore = Math.min(finalScore, 12);
    }

    finalScore = Math.min(100, Math.max(0, finalScore));

    if (finalScore < 30 && aiOutput.verdict === 'LIKELY_SAFE') {
      finalVerdict = 'LIKELY_SAFE';
    } else if (webVerification?.link_authenticity === 'FAKE_OR_SPOOFED' || forensicRiskFloor >= 70) {
      finalVerdict = 'SCAM';
    } else if (aiOutput.verdict !== 'LIKELY_SAFE') {
      finalVerdict = aiOutput.verdict;
    } else if (finalScore >= 60) {
      finalVerdict = scanType === 'news' ? 'FAKE_NEWS' : 'SCAM';
    } else if (finalScore >= 30) {
      finalVerdict = 'SUSPICIOUS';
    } else {
      finalVerdict = 'LIKELY_SAFE';
    }

    finalCategory = aiOutput.category;
    finalSummary = aiOutput.summary;
    finalExplanation = aiOutput.explanation;
    finalAction = aiOutput.recommended_action;

    const seen = new Set<string>();
    const mergedFlags: string[] = [];
    for (const f of [...finalRedFlags, ...aiOutput.red_flags]) {
      const norm = f.trim().toLowerCase().slice(0, 46);
      if (f.trim() && !seen.has(norm)) {
        seen.add(norm);
        mergedFlags.push(f.trim());
      }
    }
    finalRedFlags = finalVerdict === 'LIKELY_SAFE' && finalScore < 20 ? [] : mergedFlags.slice(0, 10);

    const delta = Math.abs(aiOutput.risk_score - ruleScore);
    confidence = Math.max(72, Math.min(97, 94 - Math.round(delta * 0.22)));
  }

  const risk_level = mapRiskLevel(finalScore);
  const { status_color, status_description } = mapStatusColor(finalScore);
  const evidence_tier = deriveEvidenceTier(finalScore, finalVerdict, confirmedMalicious);

  const originalDisplay = headline ? `${headline}\n\n${input}`.trim() : input.trim();
  const preview =
    originalDisplay.length > 140 ? `${originalDisplay.slice(0, 140)}…` : originalDisplay;

  return {
    id,
    scan_type: scanType,
    input_preview: preview,
    original_input: originalDisplay,
    verdict: finalVerdict,
    risk_score: finalScore,
    risk_level,
    status_color,
    status_description,
    evidence_tier,
    category: finalCategory,
    confidence,
    summary: finalSummary,
    red_flags: finalRedFlags,
    explanation: finalExplanation,
    recommended_action: finalAction,
    highlighted_terms: Array.from(new Set(highlightedTerms)),
    evidence_links: buildVerificationLinks(scanType, extraEvidenceLinks),
    url_report: urlReport,
    web_verification: webVerification,
    otp_forensics: otpForensics,
    rule_score: ruleScore,
    ai_score: aiOutput ? aiOutput.risk_score : null,
    demo_mode: demoMode,
    demo_reason: fallbackReason,
    saved_to_history: false,
    disclaimer: AI_DISCLAIMER,
    created_at,
  };
}
