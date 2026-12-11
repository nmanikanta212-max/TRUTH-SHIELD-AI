import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import { z } from 'zod';
import { analyzeTextRules, mapRiskLevel, mapStatusColor } from './ruleEngine.ts';
import { analyzeUrlSafety, queryFactCheckApi } from './urlAnalyzer.ts';
import type { EvidenceLink, EvidenceTier, ScanResult, ScanType, UrlTechnicalReport, Verdict } from './types.ts';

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
  'AI-assisted risk assessment — not a guarantee. Automated analysis identifies warning indicators and patterns, and cannot confirm absolute safety or 100% falsehood. Always verify high-stakes messages, links, and news through official channels.';

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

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
      const response = await ai.models.generateContent({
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
      });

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
      // If a custom model name wasn't found, fall back to the default model on the retry
      if (/404|NOT_FOUND|is not found/i.test(lastError) && activeModel !== DEFAULT_GEMINI_MODEL) {
        activeModel = DEFAULT_GEMINI_MODEL;
        continue;
      }
      // Don't retry on auth/quota errors
      if (/403|401|API_KEY_INVALID|PERMISSION_DENIED|429|RESOURCE_EXHAUSTED/i.test(lastError)) {
        break;
      }
    }
  }

  return {
    output: null,
    fallbackReason: `Live AI unavailable (${lastError.slice(0, 100)}) — fell back to rule-based engine.`,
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
}): Promise<ScanResult> {
  const id = crypto.randomUUID();
  const created_at = new Date().toISOString();
  const { scanType, input, headline, articleUrl } = params;

  let ruleScore = 0;
  let ruleVerdict: Verdict = 'LIKELY_SAFE';
  let ruleCategory = 'General';
  let ruleFlags: string[] = [];
  let highlightedTerms: string[] = [];
  let ruleSummary = '';
  let ruleExplanation = '';
  let ruleAction = '';
  let urlReport: UrlTechnicalReport | undefined;
  let confirmedMalicious = false;
  let extraEvidenceLinks: EvidenceLink[] = [];
  let promptForGemini = '';

  if (scanType === 'url') {
    const urlRes = await analyzeUrlSafety(input);
    ruleScore = urlRes.score;
    ruleFlags = urlRes.redFlags;
    highlightedTerms = urlRes.highlightedTerms;
    ruleCategory = urlRes.category;
    confirmedMalicious = urlRes.confirmedMalicious;
    urlReport = urlRes.technicalReport;

    ruleVerdict =
      ruleScore >= 60 ? 'SCAM' : ruleScore >= 30 ? 'SUSPICIOUS' : 'LIKELY_SAFE';
    ruleSummary =
      ruleScore >= 60
        ? 'High-risk phishing or spoofing indicators were detected in this URL.'
        : ruleScore >= 30
          ? 'This URL shows suspicious traits and needs verification before opening.'
          : 'No significant phishing or spoofing indicators were found in this URL structure.';
    ruleExplanation =
      ruleFlags.length > 0
        ? `Server-side inspection identified ${ruleFlags.length} technical warning indicator(s), including host/domain characteristics and redirect behavior. Do not enter credentials or payment details on unverified domains.`
        : 'The link uses HTTPS and does not match known typosquatting, shortener, or suspicious TLD heuristics. Always confirm the sender before signing in.';
    ruleAction =
      ruleScore >= 30
        ? 'Do not open this link or enter any personal details; navigate manually to the official website instead.'
        : 'Verify you trust the sender before visiting and never enter OTPs or banking credentials on unfamiliar pages.';

    promptForGemini = `Analyze this URL for phishing, brand spoofing, malware distribution, or safety.
URL: ${urlReport.normalized_url}
Server-side technical findings:
- Uses HTTPS: ${urlReport.uses_https}
- Hostname: ${urlReport.hostname}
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
    ruleFlags = ruleRes.red_flags;
    highlightedTerms = ruleRes.highlighted_terms;
    ruleSummary = ruleRes.summary;
    ruleExplanation = ruleRes.explanation;
    ruleAction = ruleRes.recommended_action;

    if (scanType === 'news') {
      const factQuery = headline || input.slice(0, 180);
      extraEvidenceLinks = await queryFactCheckApi(factQuery);
      if (articleUrl && articleUrl.trim().length > 0) {
        try {
          const urlRes = await analyzeUrlSafety(articleUrl);
          urlReport = urlRes.technicalReport;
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
Rule pre-scorer score: ${ruleScore}/100
Rule flags detected: ${ruleFlags.length > 0 ? ruleFlags.join(' | ') : 'None'}
${articleUrl ? `Associated article URL: ${articleUrl}` : ''}
User content to analyze:
"""
${combinedText}
"""`;
  }

  // Call Gemini AI (Stage 2 of Hybrid Pipeline)
  const { output: aiOutput, fallbackReason } = await callGeminiWithRetry(promptForGemini);
  const demoMode = !aiOutput;

  // Hybrid Merge: Rules first + Gemini second
  let finalScore = ruleScore;
  let finalVerdict = ruleVerdict;
  let finalCategory = ruleCategory;
  let finalSummary = ruleSummary;
  let finalExplanation = ruleExplanation;
  let finalAction = ruleAction;
  let finalRedFlags = [...ruleFlags];
  let confidence = demoMode ? 72 : 88;

  if (aiOutput) {
    // Weighted hybrid merge (65% Gemini contextual reasoning, 35% deterministic rules)
    // Preserve confirmed malicious or strong rule-based phishing signals so obvious scams aren't under-scored
    const blended = Math.round(aiOutput.risk_score * 0.65 + ruleScore * 0.35);
    finalScore = confirmedMalicious
      ? Math.max(blended, 90)
      : ruleScore >= 75 && aiOutput.risk_score < 40
        ? Math.max(blended, 62)
        : blended;

    // Ensure benign messages with zero rule flags and low AI score stay genuinely low
    if (aiOutput.verdict === 'LIKELY_SAFE' && aiOutput.risk_score <= 20 && ruleFlags.length === 0) {
      finalScore = Math.min(aiOutput.risk_score, 18);
    }

    finalScore = Math.min(100, Math.max(0, finalScore));

    // Align verdict with merged score & AI nuance
    if (finalScore < 30 && aiOutput.verdict === 'LIKELY_SAFE') {
      finalVerdict = 'LIKELY_SAFE';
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

    // Merge unique red flags (AI first for contextual clarity, then unique deterministic findings)
    const seen = new Set<string>();
    const mergedFlags: string[] = [];
    for (const f of [...aiOutput.red_flags, ...ruleFlags]) {
      const norm = f.trim().toLowerCase().slice(0, 42);
      if (f.trim() && !seen.has(norm)) {
        seen.add(norm);
        mergedFlags.push(f.trim());
      }
    }
    finalRedFlags = finalVerdict === 'LIKELY_SAFE' && finalScore < 20 ? [] : mergedFlags.slice(0, 10);

    // Confidence reflects agreement between deterministic rules and AI
    const delta = Math.abs(aiOutput.risk_score - ruleScore);
    confidence = Math.max(68, Math.min(96, 94 - Math.round(delta * 0.25)));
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
    highlighted_terms: highlightedTerms,
    evidence_links: buildVerificationLinks(scanType, extraEvidenceLinks),
    url_report: urlReport,
    rule_score: ruleScore,
    ai_score: aiOutput ? aiOutput.risk_score : null,
    demo_mode: demoMode,
    demo_reason: fallbackReason,
    saved_to_history: false,
    disclaimer: AI_DISCLAIMER,
    created_at,
  };
}
