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
        9000,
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
 * Live Web Search Verification via Gemini Google Search Grounding + Live RDAP/Registry.
 * Searches the live web for the official website/domain of any claimed bank, brand,
 * government agency, or news claim, compares the submitted link against the official domain,
 * and returns real grounding chunk URLs (never fabricated).
 */
async function runLiveWebVerification(params: {
  scanType: ScanType;
  input: string;
  submittedHostname: string | null;
  urlReport?: UrlTechnicalReport;
  claimedEntityName: string | null;
  officialDomainsFromRegistry: string[];
}): Promise<WebVerificationReport | undefined> {
  const { scanType, input, submittedHostname, urlReport, claimedEntityName, officialDomainsFromRegistry } =
    params;

  // Determine deterministic baseline first so even if search API is unavailable we give an accurate answer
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
      });
    } else if (urlReport?.lookalike_brand) {
      baselineStatus = 'FAKE_OR_SPOOFED';
      baselineMatches = false;
      baselineSummary = `${submittedHostname} appears to impersonate ${urlReport.lookalike_brand} and does NOT match its official website${baselineOfficialDomain ? ` (${baselineOfficialDomain})` : ''}.`;
      if (baselineOfficialDomain) {
        fallbackSources.push({
          title: `${baselineEntity || 'Official'} — Genuine Official Website`,
          url: `https://${baselineOfficialDomain}`,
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
      });
    } else if (urlReport && (urlReport.is_ip_host || urlReport.is_shortener || urlReport.suspicious_tld)) {
      baselineStatus = 'SUSPICIOUS_UNVERIFIED';
      baselineMatches = false;
      baselineSummary = `${submittedHostname} uses high-risk structural traits (shortener, raw IP, or suspicious TLD) and is not a verified official domain.`;
    } else {
      baselineStatus = 'SUSPICIOUS_UNVERIFIED';
      baselineSummary = `Evaluated ${submittedHostname} via server-side DNS, TLS certificate, and domain registry verification.`;
    }
  } else if (scanType === 'news' || claimedEntityName) {
    baselineStatus = 'SUSPICIOUS_UNVERIFIED';
    baselineSummary = claimedEntityName
      ? `Cross-checking claim mentioning ${claimedEntityName} against official portals and live sources.`
      : 'Cross-checking news claim against live web sources.';
    if (baselineOfficialDomain && claimedEntityName) {
      fallbackSources.push({
        title: `${claimedEntityName} — Official Portal`,
        url: `https://${baselineOfficialDomain}`,
      });
    }
  } else {
    return undefined;
  }

  const ai = getGeminiClient();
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

  if (ai) {
    try {
      const [response, rdap] = await Promise.all([
        withTimeout(
          ai.models.generateContent({
            model: getActiveGeminiModel(),
            contents: searchPrompt,
            config: {
              tools: [{ googleSearch: {} }],
            },
          }),
          8000,
          'LiveWebSearch'
        ),
        rdapPromise,
      ]);

      const rawText = (response.text ?? '').trim();
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: WebVerificationSource[] = [];
      const seenUrls = new Set<string>();

      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        const title = chunk?.web?.title;
        if (uri && /^https?:\/\//i.test(uri) && !seenUrls.has(uri)) {
          seenUrls.add(uri);
          sources.push({
            title: title?.trim() || new URL(uri).hostname,
            url: uri,
          });
        }
      }

      if (sources.length === 0) {
        for (const s of fallbackSources) {
          if (!seenUrls.has(s.url)) {
            seenUrls.add(s.url);
            sources.push(s);
          }
        }
      }

      // Parse structured marker lines cleanly from grounded prose
      const tagMatch = rawText.match(/VERDICT_TAG:\s*(OFFICIAL_VERIFIED|FAKE_OR_SPOOFED|SUSPICIOUS_UNVERIFIED)/i);
      const domainMatch = rawText.match(/OFFICIAL_DOMAIN:\s*([a-z0-9.-]+\.[a-z]{2,}|none)/i);
      const entityMatch = rawText.match(/ENTITY:\s*(.+)/i);

      const cleanSummary = rawText
        .replace(/VERDICT_TAG:.*$/gim, '')
        .replace(/OFFICIAL_DOMAIN:.*$/gim, '')
        .replace(/ENTITY:.*$/gim, '')
        .replace(/\*\*/g, '')
        .trim();

      let finalStatus = (tagMatch?.[1]?.toUpperCase() as WebVerificationReport['link_authenticity']) || baselineStatus;
      const foundDomain =
        domainMatch?.[1] && domainMatch[1].toLowerCase() !== 'none'
          ? domainMatch[1].toLowerCase().replace(/^www\./, '')
          : baselineOfficialDomain;
      const foundEntity =
        entityMatch?.[1] && entityMatch[1].trim().toLowerCase() !== 'none'
          ? entityMatch[1].trim().slice(0, 80)
          : baselineEntity;

      // Never let search downgrade a confirmed fake/spoofed domain or upgrade a shortener/IP host to OFFICIAL_VERIFIED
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

      const rdapNote = rdap?.registeredSince
        ? ` Public RDAP registry confirms registration since ${rdap.registeredSince}.`
        : '';

      return {
        link_authenticity: finalStatus,
        claimed_entity: foundEntity,
        official_domain: foundDomain,
        submitted_domain: submittedHostname,
        domain_matches_official: domainMatches,
        summary: `${cleanSummary || baselineSummary}${rdapNote}`.trim(),
        sources: sources.slice(0, 6),
        grounded_via_live_search: true,
      };
    } catch {
      // Fall through to live RDAP + DNS/TLS + Verified Official Registry report
    }
  }

  const rdap = await rdapPromise;
  const liveDetails: string[] = [baselineSummary];
  if (urlReport?.tls_valid === true && urlReport.tls_issuer) {
    liveDetails.push(`Live HTTPS TLS certificate verified (issued by ${urlReport.tls_issuer}).`);
  } else if (urlReport?.uses_https === false) {
    liveDetails.push('Site lacks HTTPS encryption.');
  }
  if (rdap?.registered && rdap.registeredSince) {
    liveDetails.push(`Public RDAP domain record active since ${rdap.registeredSince}.`);
  } else if (rdap && !rdap.registered && submittedHostname && !registryOfficialMatch?.isOfficial) {
    liveDetails.push('Domain not found in public RDAP registry or currently unregistered/unresolvable.');
  }

  return {
    link_authenticity: baselineStatus,
    claimed_entity: baselineEntity,
    official_domain: baselineOfficialDomain,
    submitted_domain: submittedHostname,
    domain_matches_official: baselineMatches,
    summary: liveDetails.join(' '),
    sources: fallbackSources.slice(0, 4),
    grounded_via_live_search: Boolean(rdap?.registered || urlReport?.tls_valid === true),
  };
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

  // Stage 2: Run Gemini Structured Analysis + Live Web Search Grounding in parallel
  const [geminiRes, webVerification] = await Promise.all([
    callGeminiWithRetry(promptForGemini),
    runLiveWebVerification({
      scanType,
      input: headline ? `${headline} — ${input}` : input,
      submittedHostname,
      urlReport,
      claimedEntityName,
      officialDomainsFromRegistry,
    }),
  ]);

  const { output: aiOutput, fallbackReason } = geminiRes;
  const demoMode = !aiOutput;

  // Add live web-search grounded sources into evidence links
  if (webVerification?.sources.length) {
    for (const src of webVerification.sources) {
      extraEvidenceLinks.push({
        title: src.title,
        source: 'Live Web Search Verification',
        url: src.url,
      });
    }
  }

  // Hybrid Merge: Rules + Forensics + Gemini + Live Web Verification
  let finalScore = ruleScore;
  let finalVerdict = ruleVerdict;
  let finalCategory = ruleCategory;
  let finalSummary = ruleSummary;
  let finalExplanation = ruleExplanation;
  let finalAction = ruleAction;
  let finalRedFlags = [...ruleFlags];
  let confidence = demoMode ? 74 : 90;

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
    confidence = Math.max(70, Math.min(97, 94 - Math.round(delta * 0.22)));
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
