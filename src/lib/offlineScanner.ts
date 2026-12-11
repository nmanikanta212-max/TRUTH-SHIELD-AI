import type { EvidenceTier, RiskLevel, ScanResult, ScanType, StatusColor, Verdict } from '../types';

const TELUGU_RE = /[\u0C00-\u0C7F]/;

interface OfflineRule {
  weight: number;
  category: string;
  regex: RegExp;
  flagEn: string;
  flagTe: string;
}

const OFFLINE_RULES: OfflineRule[] = [
  {
    weight: 36,
    category: 'Financial / OTP Fraud',
    regex: /\b(otp|upi\s*pin|mpin|cvv|atm\s*pin|bank\s+password|share\s+(?:your\s+)?code)\b|ఓటీపీ|ఓటిపి|పిన్\s*నంబర్|బ్యాంక్\s*వివరాలు/gi,
    flagEn: 'Requests confidential credentials (OTP, UPI PIN, CVV, or banking password).',
    flagTe: 'ఓటీపీ, యూపీఐ పిన్ లేదా బ్యాంక్ పాస్‌వర్డ్ అడుగుతోంది.',
  },
  {
    weight: 30,
    category: 'Lottery / Prize Scam',
    regex: /\b(congratulations.*won|lucky\s+(?:winner|draw)|lottery|jackpot|kbc\s*winner|claim\s+(?:your\s+)?prize)\b|లాటరీ|బహుమతి\s*గెలుచుకున్నారు/gi,
    flagEn: 'Promises an unsolicited lottery or high-value cash prize.',
    flagTe: 'అనూహ్యమైన లాటరీ లేదా నగదు బహుమతి ప్రలోభం చూపుతోంది.',
  },
  {
    weight: 28,
    category: 'KYC / Account Suspension Fraud',
    regex: /\b(kyc\s*(?:expired|pending|update|blocked)|account\s*(?:will\s+be\s+)?(?:blocked|suspended|frozen)|sim\s*blocked|electricity\s*disconnected)\b|కేవైసీ|ఖాతా\s*బ్లాక్/gi,
    flagEn: 'Threatens urgent bank KYC, SIM, or utility disconnection.',
    flagTe: 'కేవైసీ లేదా ఖాతా బ్లాక్ అవుతుందని బెదిరిస్తోంది.',
  },
  {
    weight: 26,
    category: 'Job / Advance-Fee Fraud',
    regex: /\b(earn\s*(?:₹|rs\.?|\$)?\s*\d{3,6}\s*(?:daily|per\s+day)|registration\s+fee|processing\s+fee|telegram\s+task|like\s+youtube\s+videos)\b|ప్రాసెసింగ్\s*ఫీజు|ఇంటి\s*నుండి\s*పని/gi,
    flagEn: 'Offers unrealistic daily task earnings or demands an upfront fee.',
    flagTe: 'ముందస్తు ఫీజు లేదా నకిలీ పార్ట్-టైమ్ ఉద్యోగ ప్రలోభం ఉంది.',
  },
  {
    weight: 20,
    category: 'Urgency & Social Engineering',
    regex: /\b(act\s+now|immediately|within\s+\d+\s*(?:minutes?|hours?)|final\s+warning|digital\s+arrest|arrest\s+warrant)\b|వెంటనే|తక్షణమే|పోలీస్\s*అరెస్ట్/gi,
    flagEn: 'Uses urgency, countdown threats, or impersonated legal panic.',
    flagTe: 'వెంటనే స్పందించాలని భయం లేదా ఒత్తిడి కలిగిస్తోంది.',
  },
  {
    weight: 26,
    category: 'Chain-Message Misinformation',
    regex: /\b(forward\s+(?:this\s+)?to\s+\d+|share\s+before\s+(?:it\s+is\s+)?deleted|100%\s+cure|doctors?\s+hate\s+this|free\s+(?:laptop|recharge)\s+for\s+all)\b|10\s*మందికి\s*షేర్|తొలగించకముందే\s*షేర్/gi,
    flagEn: 'Uses viral chain-forwarding or unverified miracle/subsidy claims.',
    flagTe: 'వైరల్ ఫార్వర్డ్ ఒత్తిడి లేదా ఆధారం లేని వాదనలు ఉన్నాయి.',
  },
  {
    weight: 34,
    category: 'Phishing / Lookalike Link',
    regex: /\b(amaz0n|paypa1|g00gle|sbi-kyc|hdfc-kyc|icici-verify|bit\.ly|tinyurl\.com|rb\.gy|cutt\.ly|https?:\/\/\d{1,3}(?:\.\d{1,3}){3}|\.(?:xyz|top|click|tk|ml|gq|buzz|loan)\b)/gi,
    flagEn: 'Contains a lookalike brand domain, URL shortener, raw IP, or high-risk TLD.',
    flagTe: 'నకిలీ బ్రాండ్ డొమైన్, షార్ట్ లింక్ లేదా అనుమానాస్పద వెబ్ చిరునామా ఉంది.',
  },
];

export function maskClientPII(raw: string): string {
  return raw
    .replace(/\b([A-Za-z0-9._%+-]{1,2})[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g, '$1***@$2')
    .replace(/(?:\+?\d{1,3}[\s-]?)?\b\d{10}\b/g, (m) => `[PHONE:****${m.replace(/\D/g, '').slice(-2)}]`)
    .replace(/\b(?:\d[\s-]?){11,18}\d\b/g, (m) => `[ID:****${m.replace(/\D/g, '').slice(-4)}]`);
}

export function detectScanTypeFromText(raw: string): ScanType {
  const trimmed = raw.trim();
  if (/^(https?:\/\/|www\.)\S+$/i.test(trimmed) || (/^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(trimmed) && !trimmed.includes(' '))) {
    return 'url';
  }
  if (/\b(forward\s+to\s+\d+|breaking|shocking\s+truth|who\s+confirmed|cures?\s+(?:cancer|diabetes))\b/i.test(trimmed)) {
    return 'news';
  }
  return 'message';
}

export function runOfflineLocalScan(rawInput: string, forcedType?: ScanType): ScanResult {
  const text = rawInput.trim();
  const scanType = forcedType ?? detectScanTypeFromText(text);
  const isTelugu = TELUGU_RE.test(text);

  let score = 6;
  const redFlags: string[] = [];
  const highlightedTerms = new Set<string>();
  let category = 'Legitimate / Low-Risk Content';
  let topWeight = 0;

  if (scanType === 'url' && /^http:\/\//i.test(text)) {
    score += 18;
    redFlags.push(isTelugu ? 'ఈ లింక్ సురక్షిత HTTPS బదులుగా HTTP ఉపయోగిస్తోంది.' : 'Uses unencrypted HTTP instead of HTTPS.');
    highlightedTerms.add('http://');
  }

  for (const rule of OFFLINE_RULES) {
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      score += rule.weight;
      redFlags.push(isTelugu ? rule.flagTe : rule.flagEn);
      if (rule.weight > topWeight) {
        topWeight = rule.weight;
        category = rule.category;
      }
      for (const m of matches.slice(0, 3)) {
        if (m.trim().length >= 2) highlightedTerms.add(m.trim());
      }
    }
  }

  if (redFlags.length === 0) {
    score = 10;
  }
  score = Math.min(98, Math.max(5, score));

  const risk_level: RiskLevel =
    score >= 85 ? 'CRITICAL' : score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW';
  const status_color: StatusColor =
    score >= 85 ? 'RED' : score >= 60 ? 'ORANGE' : score >= 30 ? 'YELLOW' : 'GREEN';
  const status_description =
    status_color === 'RED'
      ? 'Strong evidence of malicious or fraudulent activity'
      : status_color === 'ORANGE'
        ? 'Multiple suspicious indicators detected'
        : status_color === 'YELLOW'
          ? 'Needs further verification from trusted sources'
          : 'No significant warning indicators found';

  const verdict: Verdict =
    score >= 60 ? (scanType === 'news' ? 'FAKE_NEWS' : 'SCAM') : score >= 30 ? 'SUSPICIOUS' : 'LIKELY_SAFE';

  const evidence_tier: EvidenceTier =
    score >= 85
      ? 'CONFIRMED_MALICIOUS'
      : score >= 60
        ? 'SUSPICIOUS_INDICATORS'
        : score >= 30
          ? 'UNVERIFIED_CLAIM'
          : 'NO_SIGNIFICANT_INDICATORS';

  return {
    id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    scan_type: scanType,
    input_preview: text.length > 140 ? `${text.slice(0, 140)}…` : text,
    original_input: text,
    verdict,
    risk_score: score,
    risk_level,
    status_color,
    status_description,
    evidence_tier,
    category,
    confidence: 74,
    summary:
      verdict === 'LIKELY_SAFE'
        ? isTelugu
          ? 'ఆఫ్‌లైన్ నియమాల ప్రకారం ప్రధాన మోసపూరిత సంకేతాలు కనిపించలేదు.'
          : 'No significant warning indicators were detected by the on-device rule engine.'
        : isTelugu
          ? 'ఆఫ్‌లైన్ 24/7 గార్డ్ ఈ కంటెంట్‌లో అనుమానాస్పద మోస సంకేతాలను గుర్తించింది.'
          : 'The 24/7 on-device protection engine flagged high-risk scam or phishing indicators.',
    red_flags: redFlags,
    explanation:
      redFlags.length > 0
        ? 'Analyzed locally on your device using AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM offline cybersecurity rules. Re-run when online for full AI verification and live reputation checks.'
        : 'No common fraud patterns matched locally. Always verify unfamiliar senders when back online.',
    recommended_action:
      score >= 30
        ? 'Do not click links, reply, or share OTPs/UPI PINs. Verify via official channels or call 1930 in India if targeted.'
        : 'Proceed with standard caution and avoid sharing sensitive codes with unverified contacts.',
    highlighted_terms: Array.from(highlightedTerms),
    evidence_links: [
      {
        title: 'National Cyber Crime Reporting Portal (India — Helpline 1930)',
        source: 'Ministry of Home Affairs',
        url: 'https://cybercrime.gov.in/',
      },
    ],
    rule_score: score,
    ai_score: null,
    demo_mode: true,
    demo_reason: 'Offline 24/7 On-Device Rule Engine — protecting you without internet.',
    saved_to_history: false,
    disclaimer:
      'On-device rule assessment — not a guarantee. Connect to the internet for live AI contextual verification.',
    created_at: new Date().toISOString(),
  };
}
