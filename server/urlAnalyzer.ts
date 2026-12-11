import dns from 'dns/promises';
import net from 'net';
import tls from 'tls';
import { matchHostnameToOfficialEntity, OFFICIAL_ENTITY_REGISTRY } from './forensics.ts';
import type { EvidenceLink, UrlTechnicalReport } from './types.ts';

const SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'rb.gy',
  'is.gd',
  'cutt.ly',
  'shorturl.at',
  'ow.ly',
  'tiny.cc',
  'rebrand.ly',
  'bl.ink',
  's.id',
]);

const SUSPICIOUS_TLDS = new Set([
  'xyz',
  'top',
  'click',
  'loan',
  'zip',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'buzz',
  'work',
  'cam',
  'monster',
  'rest',
  'icu',
  'cyou',
]);

const TRUSTED_BRANDS: Array<{ name: string; officialDomains: string[] }> = [
  { name: 'Amazon', officialDomains: ['amazon.com', 'amazon.in', 'amzn.to'] },
  { name: 'Google', officialDomains: ['google.com', 'google.co.in', 'accounts.google.com'] },
  { name: 'PayPal', officialDomains: ['paypal.com'] },
  { name: 'Microsoft', officialDomains: ['microsoft.com', 'live.com', 'outlook.com'] },
  { name: 'Apple', officialDomains: ['apple.com', 'icloud.com'] },
  { name: 'Netflix', officialDomains: ['netflix.com'] },
  { name: 'SBI (State Bank of India)', officialDomains: ['onlinesbi.sbi', 'sbi.co.in'] },
  { name: 'HDFC Bank', officialDomains: ['hdfcbank.com'] },
  { name: 'ICICI Bank', officialDomains: ['icicibank.com'] },
  { name: 'Axis Bank', officialDomains: ['axisbank.com'] },
  { name: 'Paytm', officialDomains: ['paytm.com'] },
  { name: 'PhonePe', officialDomains: ['phonepe.com'] },
  { name: 'WhatsApp', officialDomains: ['whatsapp.com', 'wa.me'] },
  { name: 'UIDAI / Aadhaar', officialDomains: ['uidai.gov.in'] },
  { name: 'India Post', officialDomains: ['indiapost.gov.in'] },
  { name: 'Income Tax India', officialDomains: ['incometax.gov.in'] },
];

const PHISHING_KEYWORDS = [
  'verify',
  'login',
  'signin',
  'secure',
  'update',
  'kyc',
  'account',
  'confirm',
  'billing',
  'reward',
  'prize',
  'wallet',
  'claim',
  'refund',
  'unlock',
  'suspend',
  'otp',
  'upi',
];

function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::' || lower === '::1') return true;
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // fc00::/7 ULA
  if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
    return true; // fe80::/10 link-local
  }
  if (lower.startsWith('ff')) return true; // multicast
  if (lower.startsWith('::ffff:')) {
    const mappedV4 = lower.slice(7);
    if (net.isIPv4(mappedV4)) return isPrivateOrReservedIPv4(mappedV4);
  }
  return false;
}

export function isBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) return isPrivateOrReservedIPv4(ip);
  if (net.isIPv6(ip)) return isPrivateOrReservedIPv6(ip);
  return true;
}

export async function assertSsrfSafeUrl(rawUrl: string): Promise<{ safe: boolean; reason?: string; parsed?: URL }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { safe: false, reason: `Unsupported URL scheme (${parsed.protocol}). Only http and https are allowed.` };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return { safe: false, reason: 'Internal or loopback hostnames are blocked for security.' };
  }

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      return { safe: false, reason: 'Private, loopback, or metadata IP addresses are blocked.' };
    }
    return { safe: true, parsed };
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length) {
      return { safe: false, reason: 'Hostname could not be resolved via DNS.' };
    }
    for (const rec of records) {
      if (isBlockedIp(rec.address)) {
        return { safe: false, reason: 'Hostname resolves to a private, loopback, or internal IP address.' };
      }
    }
  } catch {
    return { safe: false, reason: 'DNS lookup failed or domain does not exist.' };
  }

  return { safe: true, parsed };
}

function normalizeLeet(str: string): string {
  return str
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/rn/g, 'm');
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function detectLookalikeBrand(hostname: string): string | null {
  const lowerHost = hostname.toLowerCase().replace(/^www\./, '');
  // If this exact hostname belongs to an official verified domain, it is NOT a lookalike
  if (matchHostnameToOfficialEntity(lowerHost)) {
    return null;
  }

  const labels = lowerHost.split('.');
  const sld = labels.length >= 2 ? labels[labels.length - 2] : lowerHost;
  const fullNormalized = normalizeLeet(lowerHost);
  const sldNormalized = normalizeLeet(sld);

  const allBrands = [
    ...OFFICIAL_ENTITY_REGISTRY.map((e) => ({ name: e.name, officialDomains: e.officialDomains, aliases: e.aliases })),
    ...TRUSTED_BRANDS.map((b) => ({ name: b.name, officialDomains: b.officialDomains, aliases: [] as string[] })),
  ];

  for (const brand of allBrands) {
    const isOfficial = brand.officialDomains.some(
      (d) => lowerHost === d || lowerHost.endsWith(`.${d}`)
    );
    if (isOfficial) return null;

    const brandTokens = Array.from(
      new Set([
        ...brand.officialDomains.map((d) => d.split('.')[0]),
        ...brand.aliases.filter((a) => !a.includes(' ') && a.length >= 3),
      ])
    );

    for (const token of brandTokens) {
      if (token.length < 3) continue;
      if (fullNormalized.includes(token)) {
        return brand.name;
      }
      // Check close Levenshtein match on main SLD tokens split by hyphen
      for (const part of sldNormalized.split('-')) {
        if (part.length >= 4 && Math.abs(part.length - token.length) <= 2) {
          const dist = levenshtein(part, token);
          if (dist > 0 && dist <= (token.length >= 6 ? 2 : 1)) {
            return brand.name;
          }
        }
      }
    }
  }
  return null;
}

async function inspectTlsCertificateSafely(parsed: URL): Promise<{
  tlsValid: boolean | null;
  tlsIssuer: string | null;
  tlsSubject: string | null;
}> {
  if (parsed.protocol !== 'https:') {
    return { tlsValid: false, tlsIssuer: null, tlsSubject: null };
  }
  const ssrfCheck = await assertSsrfSafeUrl(parsed.toString());
  if (!ssrfCheck.safe) {
    return { tlsValid: null, tlsIssuer: null, tlsSubject: null };
  }

  const port = parsed.port ? Number(parsed.port) : 443;
  const hostname = parsed.hostname;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: { tlsValid: boolean | null; tlsIssuer: string | null; tlsSubject: string | null }) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    try {
      const socket = tls.connect(
        {
          host: hostname,
          port: Number.isFinite(port) && port > 0 && port < 65536 ? port : 443,
          servername: net.isIP(hostname) ? undefined : hostname,
          rejectUnauthorized: false,
          timeout: 3000,
        },
        () => {
          try {
            const cert = socket.getPeerCertificate();
            const issuerOrg =
              (typeof cert.issuer?.O === 'string' && cert.issuer.O) ||
              (typeof cert.issuer?.CN === 'string' && cert.issuer.CN) ||
              null;
            const subjectCn =
              (typeof cert.subject?.CN === 'string' && cert.subject.CN) ||
              (typeof cert.subject?.O === 'string' && cert.subject.O) ||
              null;
            const valid = Boolean(socket.authorized);
            socket.end();
            finish({ tlsValid: valid, tlsIssuer: issuerOrg, tlsSubject: subjectCn });
          } catch {
            socket.destroy();
            finish({ tlsValid: null, tlsIssuer: null, tlsSubject: null });
          }
        }
      );

      socket.setTimeout(3000, () => {
        socket.destroy();
        finish({ tlsValid: null, tlsIssuer: null, tlsSubject: null });
      });
      socket.on('error', () => {
        socket.destroy();
        finish({ tlsValid: null, tlsIssuer: null, tlsSubject: null });
      });
    } catch {
      finish({ tlsValid: null, tlsIssuer: null, tlsSubject: null });
    }
  });
}

async function inspectRedirectChainSafely(startUrl: string): Promise<{
  chain: Array<{ url: string; status: number }>;
  blockedReason: string | null;
}> {
  const chain: Array<{ url: string; status: number }> = [];
  let current = startUrl;
  const maxHops = 5;

  for (let hop = 0; hop < maxHops; hop++) {
    const check = await assertSsrfSafeUrl(current);
    if (!check.safe) {
      return { chain, blockedReason: check.reason ?? 'Blocked unsafe target.' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(current, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'TruthShieldAI-SafeInspector/1.0',
        },
      });
      clearTimeout(timer);
      chain.push({ url: current, status: res.status });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) break;
        current = new URL(loc, current).toString();
      } else {
        break;
      }
    } catch (err) {
      clearTimeout(timer);
      const msg = err instanceof Error && err.name === 'AbortError'
        ? 'Connection timed out during safe HEAD inspection.'
        : 'Host unreachable during safe HEAD inspection (heuristic analysis still applied).';
      return { chain, blockedReason: msg };
    }
  }

  return { chain, blockedReason: null };
}

export function isPlausibleApiKey(raw?: string): boolean {
  const key = raw?.trim();
  if (!key || key.length < 20) return false;
  if (/^MY_|^YOUR_|^PLACEHOLDER|^REPLACE|^TEST/i.test(key)) return false;
  if (/^\d+$/.test(key)) return false;
  return true;
}

async function checkSafeBrowsing(url: string): Promise<{
  provider: string;
  status: 'flagged' | 'clean' | 'unavailable';
  detail: string;
}> {
  const apiKey = process.env.SAFE_BROWSING_API_KEY?.trim();
  if (!isPlausibleApiKey(apiKey)) {
    return {
      provider: 'Google Safe Browsing',
      status: 'unavailable',
      detail: 'API key not configured — relying on structural heuristics and AI analysis.',
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey!)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          client: { clientId: 'truth-shield-ai', clientVersion: '1.0.0' },
          threatInfo: {
            threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
            platformTypes: ['ANY_PLATFORM'],
            threatEntryTypes: ['URL'],
            threatEntries: [{ url }],
          },
        }),
      }
    );
    clearTimeout(timer);
    if (!res.ok) {
      return {
        provider: 'Google Safe Browsing',
        status: 'unavailable',
        detail:
          res.status === 400 || res.status === 401 || res.status === 403
            ? 'Optional API key inactive or unauthorized — relying on structural heuristics and AI analysis.'
            : `Reputation service temporarily unavailable (HTTP ${res.status}).`,
      };
    }
    const data = (await res.json()) as { matches?: Array<{ threatType?: string }> };
    if (data.matches && data.matches.length > 0) {
      const types = data.matches.map((m) => m.threatType).filter(Boolean).join(', ');
      return {
        provider: 'Google Safe Browsing',
        status: 'flagged',
        detail: `Confirmed threat listing: ${types || 'Malicious URL'}.`,
      };
    }
    return {
      provider: 'Google Safe Browsing',
      status: 'clean',
      detail: 'Not listed on Google Safe Browsing blocklists at time of check.',
    };
  } catch {
    clearTimeout(timer);
    return {
      provider: 'Google Safe Browsing',
      status: 'unavailable',
      detail: 'Reputation lookup timed out.',
    };
  }
}

async function checkVirusTotal(url: string): Promise<{
  provider: string;
  status: 'flagged' | 'clean' | 'unavailable';
  detail: string;
}> {
  const apiKey = process.env.VIRUSTOTAL_API_KEY?.trim();
  if (!isPlausibleApiKey(apiKey)) {
    return {
      provider: 'VirusTotal',
      status: 'unavailable',
      detail: 'API key not configured — optional live reputation check inactive.',
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const urlId = Buffer.from(url).toString('base64url');
    const res = await fetch(`https://www.virustotal.com/api/v3/urls/${urlId}`, {
      headers: { 'x-apikey': apiKey! },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return {
        provider: 'VirusTotal',
        status: 'unavailable',
        detail:
          res.status === 404
            ? 'No prior VirusTotal report cached for this URL.'
            : res.status === 400 || res.status === 401 || res.status === 403
              ? 'Optional API key inactive or unauthorized — relying on structural heuristics and AI analysis.'
              : `Reputation service temporarily unavailable (HTTP ${res.status}).`,
      };
    }
    const data = (await res.json()) as {
      data?: { attributes?: { last_analysis_stats?: { malicious?: number; suspicious?: number } } };
    };
    const stats = data.data?.attributes?.last_analysis_stats;
    const mal = stats?.malicious ?? 0;
    const susp = stats?.suspicious ?? 0;
    if (mal > 0 || susp > 1) {
      return {
        provider: 'VirusTotal',
        status: 'flagged',
        detail: `Flagged by ${mal} malicious and ${susp} suspicious security vendors.`,
      };
    }
    return {
      provider: 'VirusTotal',
      status: 'clean',
      detail: 'Zero security vendor detections in cached VirusTotal report.',
    };
  } catch {
    clearTimeout(timer);
    return {
      provider: 'VirusTotal',
      status: 'unavailable',
      detail: 'VirusTotal lookup timed out.',
    };
  }
}

export async function queryFactCheckApi(query: string): Promise<EvidenceLink[]> {
  const apiKey = process.env.FACT_CHECK_API_KEY?.trim();
  if (!isPlausibleApiKey(apiKey)) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const trimmed = query.trim().slice(0, 200);
    const res = await fetch(
      `https://factchecktools.googleapis.com/v1alpha1/claims:search?query=${encodeURIComponent(trimmed)}&key=${encodeURIComponent(apiKey!)}&pageSize=4`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      claims?: Array<{
        text?: string;
        claimReview?: Array<{
          publisher?: { name?: string };
          url?: string;
          title?: string;
          textualRating?: string;
        }>;
      }>;
    };
    const links: EvidenceLink[] = [];
    for (const claim of data.claims ?? []) {
      const review = claim.claimReview?.[0];
      if (review?.url && /^https?:\/\//i.test(review.url)) {
        links.push({
          title: review.title || claim.text || 'Fact-Check Review',
          source: review.publisher?.name || 'Fact Check Tools',
          url: review.url,
          rating: review.textualRating,
        });
      }
    }
    return links;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export async function analyzeUrlSafety(rawInput: string): Promise<{
  score: number;
  redFlags: string[];
  highlightedTerms: string[];
  category: string;
  confirmedMalicious: boolean;
  technicalReport: UrlTechnicalReport;
}> {
  const trimmed = rawInput.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('Please enter a valid web address (e.g., https://example.com).');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs can be analyzed.');
  }

  const hostname = parsed.hostname.toLowerCase();
  const labels = hostname.split('.').filter(Boolean);
  const tld = labels.length >= 2 ? labels[labels.length - 1] : '';
  const subdomainCount = Math.max(0, labels.length - 2);
  const usesHttps = parsed.protocol === 'https:';
  const isIpHost = net.isIP(hostname) !== 0;
  const isShortener = SHORTENER_DOMAINS.has(hostname.replace(/^www\./, ''));
  const suspiciousTld = SUSPICIOUS_TLDS.has(tld);
  const lookalikeBrand = detectLookalikeBrand(hostname);

  let score = 5;
  const redFlags: string[] = [];
  const highlightedTerms: string[] = [];
  let category = 'Web Link Analysis';
  let confirmedMalicious = false;

  if (!usesHttps) {
    score += 18;
    redFlags.push('Uses unencrypted HTTP instead of HTTPS.');
    highlightedTerms.push('http://');
  }

  if (isIpHost) {
    score += 35;
    redFlags.push(`Uses a raw IP address (${hostname}) instead of a registered domain name.`);
    highlightedTerms.push(hostname);
    category = 'Suspicious IP-Hosted Phishing';
  }

  if (lookalikeBrand) {
    score += 42;
    redFlags.push(`Possible lookalike / typosquatted domain impersonating ${lookalikeBrand}.`);
    highlightedTerms.push(hostname);
    category = 'Brand Spoofing / Phishing';
  }

  if (isShortener) {
    score += 24;
    redFlags.push(`Uses URL shortener (${hostname}) which conceals the final destination.`);
    highlightedTerms.push(hostname);
    if (category === 'Web Link Analysis') category = 'Obfuscated / Shortened URL';
  }

  if (suspiciousTld) {
    score += 18;
    redFlags.push(`Uses an uncommon or frequently abused top-level domain (.${tld}).`);
    highlightedTerms.push(`.${tld}`);
  }

  if (subdomainCount >= 3) {
    score += 18;
    redFlags.push(`Contains excessive subdomains (${subdomainCount} levels) often used to mimic trusted sites.`);
    highlightedTerms.push(hostname);
  }

  if (hostname.includes('xn--')) {
    score += 25;
    redFlags.push('Uses Punycode (IDN) encoding, which can disguise lookalike homograph characters.');
    highlightedTerms.push('xn--');
    category = 'Homograph / Spoofed Domain';
  }

  if (parsed.username || parsed.password || trimmed.includes('@')) {
    score += 32;
    redFlags.push('Contains an "@" credential prefix in the URL designed to mislead users about the real host.');
    highlightedTerms.push('@');
    category = 'Credential Spoofing URL';
  }

  const lowerFull = normalized.toLowerCase();
  const matchedKeywords = PHISHING_KEYWORDS.filter((kw) => lowerFull.includes(kw));
  if (matchedKeywords.length >= 2) {
    score += 18;
    redFlags.push(`URL path/domain packs multiple high-risk phishing keywords (${matchedKeywords.slice(0, 4).join(', ')}).`);
    highlightedTerms.push(...matchedKeywords.slice(0, 4));
  } else if (matchedKeywords.length === 1 && (lookalikeBrand || suspiciousTld || !usesHttps)) {
    score += 10;
    highlightedTerms.push(matchedKeywords[0]);
  }

  if (normalized.length > 110) {
    score += 8;
    redFlags.push('Unusually long URL string that may obscure tracking or phishing parameters.');
  }

  const officialRegistryMatch = matchHostnameToOfficialEntity(hostname);

  // Safe server-side redirect inspection + TLS certificate check + optional reputation checks in parallel
  const [redirectResult, tlsInfo, safeBrowsing, virusTotal] = await Promise.all([
    inspectRedirectChainSafely(normalized),
    inspectTlsCertificateSafely(parsed),
    checkSafeBrowsing(normalized),
    checkVirusTotal(normalized),
  ]);

  const dnsResolved =
    redirectResult.chain.length > 0 ||
    !(redirectResult.blockedReason && /DNS lookup failed|could not be resolved/i.test(redirectResult.blockedReason));

  if (usesHttps && tlsInfo.tlsValid === false && tlsInfo.tlsIssuer) {
    score += 24;
    redFlags.push('HTTPS TLS certificate failed standard verification (self-signed, expired, or hostname mismatch).');
    highlightedTerms.push(hostname);
  }

  if (redirectResult.chain.length >= 3) {
    score += 15;
    redFlags.push(`Redirects across ${redirectResult.chain.length} hops, obscuring the destination.`);
  }

  // If a redirect resolved to a lookalike or suspicious host, flag it too
  if (redirectResult.chain.length > 1) {
    const finalHop = redirectResult.chain[redirectResult.chain.length - 1].url;
    try {
      const finalHost = new URL(finalHop).hostname.toLowerCase();
      const finalBrand = detectLookalikeBrand(finalHost);
      if (finalBrand && !lookalikeBrand) {
        score += 35;
        redFlags.push(`Redirect destination (${finalHost}) appears to impersonate ${finalBrand}.`);
        highlightedTerms.push(finalHost);
      }
    } catch {
      // ignore invalid hop
    }
  }

  const reputationChecks = [safeBrowsing, virusTotal];
  for (const rep of reputationChecks) {
    if (rep.status === 'flagged') {
      score = Math.max(score + 45, 90);
      confirmedMalicious = true;
      category = 'Confirmed Malicious / Phishing URL';
      redFlags.unshift(`${rep.provider}: ${rep.detail}`);
    }
  }

  if (redFlags.length === 0) {
    score = officialRegistryMatch?.isOfficial ? 4 : 8;
    category = officialRegistryMatch?.isOfficial
      ? `Verified Official Portal (${officialRegistryMatch.entity.name})`
      : 'Legitimate / Low-Risk URL';
  }

  score = Math.min(99, Math.max(4, score));

  return {
    score,
    redFlags,
    highlightedTerms: Array.from(new Set(highlightedTerms)),
    category,
    confirmedMalicious,
    technicalReport: {
      normalized_url: normalized,
      scheme: parsed.protocol.replace(':', ''),
      hostname,
      uses_https: usesHttps,
      is_ip_host: isIpHost,
      is_shortener: isShortener,
      subdomain_count: subdomainCount,
      tld: tld || 'none',
      suspicious_tld: suspiciousTld,
      lookalike_brand: lookalikeBrand,
      dns_resolved: dnsResolved,
      tls_valid: tlsInfo.tlsValid,
      tls_issuer: tlsInfo.tlsIssuer,
      tls_subject: tlsInfo.tlsSubject,
      official_domain_match: officialRegistryMatch
        ? {
            entity: officialRegistryMatch.entity.name,
            official_domains: officialRegistryMatch.entity.officialDomains,
            is_official: officialRegistryMatch.isOfficial,
          }
        : null,
      redirect_chain: redirectResult.chain,
      redirect_blocked_reason: redirectResult.blockedReason,
      reputation_checks: reputationChecks,
    },
  };
}
