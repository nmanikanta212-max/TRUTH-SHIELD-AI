import { GoogleGenAI } from '@google/genai';
import { getActiveGeminiModel, hasConfiguredGeminiKey } from './geminiService.ts';
import type { EvidenceLink, WebVerificationReport } from './types.ts';

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeHost(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  if (!cleaned || !cleaned.includes('.') || /\s/.test(cleaned)) return null;
  return cleaned;
}

function extractGroundingSources(response: unknown): Array<{ title: string; url: string }> {
  const sources: Array<{ title: string; url: string }> = [];
  const seen = new Set<string>();
  const r = response as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      };
    }>;
  };
  const chunks = r.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  for (const chunk of chunks) {
    const uri = chunk.web?.uri?.trim();
    const title = chunk.web?.title?.trim() || 'Verified Web Source';
    if (uri && isSafeHttpUrl(uri) && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title, url: uri });
    }
  }
  return sources.slice(0, 6);
}

function parseJsonFromGroundedText(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function getSearchClient(): GoogleGenAI | null {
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

/**
 * Uses Gemini with live Google Search Grounding to verify whether a submitted URL
 * belongs to an official organization/bank/government site or is a fake/impersonation domain.
 */
export async function verifyUrlWithWebSearch(params: {
  url: string;
  hostname: string;
  lookalikeBrand: string | null;
}): Promise<WebVerificationReport | null> {
  const ai = getSearchClient();
  if (!ai) return null;

  const submittedHost = params.hostname.toLowerCase().replace(/^www\./, '');
  const prompt = `Search the live web to verify the authenticity of this website/domain: "${params.url}" (hostname: "${submittedHost}").
${params.lookalikeBrand ? `Heuristic detector suspects it may impersonate: "${params.lookalikeBrand}".` : ''}

Determine:
1. What organization, bank, government portal, or brand (if any) is this link associated with or pretending to be?
2. What is the REAL, official primary domain and HTTPS URL of that organization according to live web search?
3. Does "${submittedHost}" genuinely belong to that official organization (exact domain or verified official subdomain), OR is it a fake/phishing/impersonation/unverified domain?

Reply ONLY with valid JSON (no markdown outside JSON):
{
  "status": "VERIFIED_OFFICIAL" | "FAKE_OR_IMPERSONATION" | "UNVERIFIED",
  "claimed_entity": "<organization/brand name or null>",
  "official_domain": "<official root domain e.g. onlinesbi.sbi or null>",
  "official_url": "<official https:// URL or null>",
  "submitted_matches_official": true | false | null,
  "summary": "<2 concise factual sentences explaining what live web search found>"
}
Never invent URLs or facts. If the domain is unknown or unverified on the live web, use "UNVERIFIED".`;

  try {
    const response = await ai.models.generateContent({
      model: getActiveGeminiModel(),
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const groundedSources = extractGroundingSources(response);
    const parsed = parseJsonFromGroundedText(response.text ?? '');
    if (!parsed) {
      return {
        status: 'UNVERIFIED',
        claimed_entity: params.lookalikeBrand,
        official_domain: null,
        official_url: null,
        submitted_matches_official: null,
        summary: (response.text ?? 'Live web search completed without a definitive official domain match.').slice(0, 360),
        grounded_sources: groundedSources,
        used_live_search: true,
      };
    }

    const rawStatus = String(parsed.status || 'UNVERIFIED').toUpperCase();
    const status: WebVerificationReport['status'] =
      rawStatus === 'VERIFIED_OFFICIAL' || rawStatus === 'FAKE_OR_IMPERSONATION'
        ? rawStatus
        : 'UNVERIFIED';

    const officialDomain = normalizeHost(typeof parsed.official_domain === 'string' ? parsed.official_domain : null);
    const officialUrlRaw = typeof parsed.official_url === 'string' ? parsed.official_url.trim() : null;
    const officialUrl = officialUrlRaw && isSafeHttpUrl(officialUrlRaw) ? officialUrlRaw : officialDomain ? `https://${officialDomain}` : null;

    // Double-check domain equality deterministically so AI can never falsely mark a mismatching domain as official
    let deterministicMatch: boolean | null =
      typeof parsed.submitted_matches_official === 'boolean' ? parsed.submitted_matches_official : null;
    let finalStatus = status;

    if (officialDomain) {
      const exactOrSub = submittedHost === officialDomain || submittedHost.endsWith(`.${officialDomain}`);
      deterministicMatch = exactOrSub;
      if (!exactOrSub && finalStatus === 'VERIFIED_OFFICIAL') {
        finalStatus = 'FAKE_OR_IMPERSONATION';
      }
    }

    return {
      status: finalStatus,
      claimed_entity: typeof parsed.claimed_entity === 'string' && parsed.claimed_entity.trim() ? parsed.claimed_entity.trim() : params.lookalikeBrand,
      official_domain: officialDomain,
      official_url: officialUrl,
      submitted_matches_official: deterministicMatch,
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim().slice(0, 420)
          : 'Live web search verification completed.',
      grounded_sources: groundedSources,
      used_live_search: true,
    };
  } catch {
    return null;
  }
}

/**
 * Direct Official Link Lookup: lets users search any bank, company, or government service
 * and get its genuine official website directly from live Google Search Grounding.
 */
export async function lookupOfficialWebsite(query: string): Promise<{
  query: string;
  entity_name: string;
  official_domain: string | null;
  official_url: string | null;
  official_helpline: string | null;
  safety_tips: string[];
  summary: string;
  grounded_sources: Array<{ title: string; url: string }>;
  used_live_search: boolean;
}> {
  const cleanedQuery = query.trim();
  const ai = getSearchClient();
  if (!ai) {
    return {
      query: cleanedQuery,
      entity_name: cleanedQuery,
      official_domain: null,
      official_url: null,
      official_helpline: null,
      safety_tips: [
        'Live web search requires an active Gemini API key. Check official government portals (.gov.in) or the website printed on the back of your bank card.',
      ],
      summary: 'Demo mode active — live Google Search lookup is unavailable without a configured API key.',
      grounded_sources: [],
      used_live_search: false,
    };
  }

  const prompt = `Search the live web for the genuine, official website and customer helpline of: "${cleanedQuery}".
Return ONLY valid JSON:
{
  "entity_name": "<official name of the bank, company, or government portal>",
  "official_domain": "<official root domain e.g. onlinesbi.sbi or null>",
  "official_url": "<official https:// URL or null>",
  "official_helpline": "<official toll-free helpline number if publicly verified, else null>",
  "summary": "<1-2 plain sentences confirming the official website and how to recognize it>",
  "safety_tips": ["<tip 1 to spot fake lookalikes of this brand>", "<tip 2>"]
}
Never invent domains or phone numbers. Use only verified official results from Google Search.`;

  const response = await ai.models.generateContent({
    model: getActiveGeminiModel(),
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const groundedSources = extractGroundingSources(response);
  const parsed = parseJsonFromGroundedText(response.text ?? '');

  const officialDomain = normalizeHost(typeof parsed?.official_domain === 'string' ? parsed.official_domain : null);
  const rawUrl = typeof parsed?.official_url === 'string' ? parsed.official_url.trim() : null;
  const officialUrl = rawUrl && isSafeHttpUrl(rawUrl) ? rawUrl : officialDomain ? `https://${officialDomain}` : null;

  return {
    query: cleanedQuery,
    entity_name:
      typeof parsed?.entity_name === 'string' && parsed.entity_name.trim()
        ? parsed.entity_name.trim()
        : cleanedQuery,
    official_domain: officialDomain,
    official_url: officialUrl,
    official_helpline:
      typeof parsed?.official_helpline === 'string' && parsed.official_helpline.trim()
        ? parsed.official_helpline.trim()
        : null,
    safety_tips: Array.isArray(parsed?.safety_tips)
      ? parsed.safety_tips.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 4)
      : [
          'Always check the exact domain spelling before logging in.',
          'Never enter OTPs, UPI PINs, or card CVVs on links received via SMS or WhatsApp.',
        ],
    summary:
      typeof parsed?.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : (response.text ?? 'Unable to verify official domain from live web search.').slice(0, 360),
    grounded_sources: groundedSources,
    used_live_search: true,
  };
}

/**
 * Uses live Google Search Grounding to fetch real supporting web links for news claims or scam alerts.
 */
export async function searchWebEvidenceForClaim(claim: string): Promise<EvidenceLink[]> {
  const ai = getSearchClient();
  if (!ai) return [];
  try {
    const response = await ai.models.generateContent({
      model: getActiveGeminiModel(),
      contents: `Find reputable news articles, official government notices, or fact-check pages about this claim: "${claim.slice(0, 300)}". Summarize in 1 short sentence.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });
    const sources = extractGroundingSources(response);
    return sources.slice(0, 4).map((s) => ({
      title: s.title,
      source: 'Live Google Search Grounding',
      url: s.url,
    }));
  } catch {
    return [];
  }
}
