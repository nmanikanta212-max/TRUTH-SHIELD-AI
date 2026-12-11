import type { RiskLevel, StatusColor, Verdict } from './types.ts';

export interface RuleAssessment {
  rule_score: number;
  verdict: Verdict;
  category: string;
  red_flags: string[];
  highlighted_terms: string[];
  summary: string;
  explanation: string;
  recommended_action: string;
  embedded_urls: string[];
  is_telugu: boolean;
}

interface PatternRule {
  id: string;
  weight: number;
  category: string;
  regex: RegExp;
  flagEn: string;
  flagTe: string;
}

const TELUGU_SCRIPT_RE = /[\u0C00-\u0C7F]/;

const MESSAGE_RULES: PatternRule[] = [
  {
    id: 'otp_pin_request',
    weight: 34,
    category: 'Financial / OTP Fraud',
    regex: /\b(otp|one[\s-]?time\s+password|upi\s*pin|mpin|atm\s*pin|cvv|card\s+pin|bank\s+password|netbanking\s+password|share\s+(?:your\s+)?code)\b|ఓటీపీ|ఓటిపి|పిన్\s*నంబర్|పాస్‌వర్డ్|బ్యాంక్\s*వివరాలు/gi,
    flagEn: 'Requests sensitive credentials (OTP, UPI PIN, CVV, or banking password).',
    flagTe: 'ఓటీపీ, యూపీఐ పిన్ లేదా బ్యాంక్ పాస్‌వర్డ్ వంటి సున్నితమైన వివరాలు అడుగుతోంది.',
  },
  {
    id: 'kyc_suspension',
    weight: 28,
    category: 'KYC / Account Impersonation',
    regex: /\b(kyc\s*(?:expired|pending|update|blocked|suspended|verification)|pan\s*(?:update|blocked)|account\s*(?:will\s+be\s+)?(?:blocked|suspended|frozen|deactivated|closed)|sim\s*(?:blocked|deactivated)|electricity\s*(?:bill|disconnected))\b|కేవైసీ|ఖాతా\s*బ్లాక్|ఖాతా\s*నిలిపివేయబడుతుంది|సిమ్\s*బ్లాక్/gi,
    flagEn: 'Uses account suspension or urgent KYC / utility disconnection threats.',
    flagTe: 'ఖాతా బ్లాక్ అవుతుందని లేదా కేవైసీ అప్‌డేట్ చేయాలని బెదిరిస్తోంది.',
  },
  {
    id: 'lottery_prize',
    weight: 30,
    category: 'Lottery / Prize Scam',
    regex: /\b(congratulations[\s!]*you\s+(?:have\s+)?won|lucky\s+(?:winner|draw)|lottery|jackpot|kbc\s*(?:winner|lottery)|won\s*(?:₹|rs\.?|inr|\$|usd)?\s*[\d,]+|claim\s+(?:your\s+)?(?:prize|reward|cashback|bonus))\b|లాటరీ|బహుమతి\s*గెలుచుకున్నారు|అభినందనలు.*గెలుచుకున్నారు|లక్షలు\s*గెలిచారు/gi,
    flagEn: 'Promises an unexpected cash prize, lottery win, or unsolicited reward.',
    flagTe: 'అనూహ్యమైన లాటరీ లేదా భారీ నగదు బహుమతి గెలుచుకున్నారని ప్రలోభపెడుతోంది.',
  },
  {
    id: 'urgency_pressure',
    weight: 18,
    category: 'Social Engineering',
    regex: /\b(act\s+now|immediately|within\s+\d+\s*(?:minutes?|hours?|hrs?)|urgent(?:ly)?|last\s+chance|final\s+(?:warning|notice)|expires?\s+(?:today|soon|in\s+\d+)|don'?t\s+ignore|right\s+now|asap)\b|వెంటనే|తక్షణమే|చివరి\s*అవకాశం|అత్యవసరం/gi,
    flagEn: 'Applies artificial urgency or countdown pressure to prevent verification.',
    flagTe: 'ఆలోచించే సమయం ఇవ్వకుండా వెంటనే స్పందించాలని ఒత్తిడి చేస్తోంది.',
  },
  {
    id: 'upfront_fee',
    weight: 26,
    category: 'Advance-Fee Fraud',
    regex: /\b(processing\s+fee|registration\s+fee|security\s+deposit|pay\s+(?:₹|rs\.?|\$)?\s*\d+\s*(?:to\s+(?:release|unlock|claim))|transfer\s+fee|tax\s+clearance\s+fee|customs?\s+fee|release\s+charges?)\b|ప్రాసెసింగ్\s*ఫీజు|రిజిస్ట్రేషన్\s*ఫీజు|ముందస్తు\s*చెల్లింపు/gi,
    flagEn: 'Demands an upfront processing, customs, or registration fee to unlock funds or a job.',
    flagTe: 'డబ్బు లేదా ఉద్యోగం కోసం ముందస్తు ఫీజు చెల్లించాలని అడుగుతోంది.',
  },
  {
    id: 'impersonation_authority',
    weight: 22,
    category: 'Brand / Authority Impersonation',
    regex: /\b(rbi|reserve\s+bank|income\s+tax|trai|cbi|cyber\s+police|customs\s+department|fedex\s+parcel|digital\s+arrest|arrest\s+warrant|sbi\s+(?:yono|kyc|alert)|hdfc\s+kyc|icici\s+kyc|uidai|aadhaar\s+suspended)\b|పోలీస్\s*అరెస్ట్|ఆధార్\s*బ్లాక్|ఆర్బీఐ|ఇన్‌కమ్\s*టాక్స్/gi,
    flagEn: 'Claims to represent a bank, regulator, courier, or law enforcement authority.',
    flagTe: 'బ్యాంక్, ప్రభుత్వం లేదా పోలీస్ అధికారుల పేరుతో నమ్మించడానికి ప్రయత్నిస్తోంది.',
  },
  {
    id: 'fake_job_task',
    weight: 24,
    category: 'Job / Part-Time Task Scam',
    regex: /\b(work\s+from\s+home.*(?:earn|₹|rs\.?)\s*\d+|earn\s*(?:₹|rs\.?|\$)?\s*\d{3,6}\s*(?:daily|per\s+day|weekly)|like\s+youtube\s+videos|telegram\s+task|part[\s-]?time\s+(?:online\s+)?job.*(?:daily|guaranteed)|no\s+experience\s+needed.*daily)\b|ఇంటి\s*నుండి\s*పని.*రోజుకు|పార్ట్\s*టైమ్\s*జాబ్/gi,
    flagEn: 'Promotes unrealistic daily work-from-home earnings or prepaid task schemes.',
    flagTe: 'సులభమైన ఆన్‌లైన్ పనులతో రోజుకు భారీ సంపాదన వస్తుందని ఆశ చూపుతోంది.',
  },
  {
    id: 'click_link_cta',
    weight: 16,
    category: 'Phishing',
    regex: /\b(click\s+(?:this|the|here|below)\s*(?:link)?|tap\s+here\s+to\s+(?:verify|claim|update)|verify\s+now\s+at|login\s+immediately|open\s+this\s+link)\b|ఈ\s*లింక్\s*క్లిక్\s*చేయండి|లింక్\s*ఓపెన్\s*చేయండి/gi,
    flagEn: 'Pushes you to click an unverified link to claim, verify, or restore access.',
    flagTe: 'ధృవీకరించని లింక్‌పై క్లిక్ చేయాలని కోరుతోంది.',
  },
  {
    id: 'generic_greeting',
    weight: 8,
    category: 'Phishing',
    regex: /\b(dear\s+(?:customer|user|valued\s+member|account\s+holder|beneficiary|winner|sir\/madam))\b/gi,
    flagEn: 'Uses an impersonal generic greeting rather than your verified name.',
    flagTe: 'మీ పేరు లేకుండా సాధారణ సంబోధన ఉపయోగిస్తోంది.',
  },
];

const NEWS_RULES: PatternRule[] = [
  {
    id: 'chain_forward',
    weight: 30,
    category: 'Chain-Message Misinformation',
    regex: /\b(forward\s+(?:this\s+)?to\s+\d+\s*(?:people|groups?|friends?)|share\s+(?:this\s+)?(?:with\s+everyone|before\s+(?:it\s+is\s+|they\s+)deleted)|send\s+to\s+\d+\s+contacts|whatsapp\s+university|forwarded\s+as\s+received)\b|10\s*మందికి\s*షేర్|అందరికీ\s*ఫార్వర్డ్\s*చేయండి|తొలగించకముందే\s*షేర్/gi,
    flagEn: 'Uses viral chain-forwarding pressure ("forward to 10 people" or "share before deleted").',
    flagTe: 'చాలా మందికి ఫార్వర్డ్ చేయమని లేదా తొలగించకముందే షేర్ చేయమని కోరుతోంది.',
  },
  {
    id: 'sensational_clickbait',
    weight: 22,
    category: 'Sensational / Clickbait Claim',
    regex: /\b(shocking\s+truth|media\s+(?:won'?t|refuses?\s+to)\s+tell\s+you|100%\s+(?:proven|guaranteed|confirmed|cure)|secret\s+(?:they\s+hide|exposed)|banned\s+overnight|breaking\s*!{2,}|exposed\s*!{2,}|big\s+alert\s*!)\b|షాకింగ్\s*నిజం|మీడియా\s*చెప్పని\s*నిజం|100%\s*నిజం/gi,
    flagEn: 'Uses sensational clickbait framing or conspiracy-style suppression claims.',
    flagTe: 'సంచలనాత్మక శీర్షికలు లేదా ఆధారం లేని ఆరోపణలను ఉపయోగిస్తోంది.',
  },
  {
    id: 'health_miracle',
    weight: 32,
    category: 'Health Misinformation',
    regex: /\b(cures?\s+(?:cancer|diabetes|covid|asthma|heart\s+disease)\s+in\s+\d+\s*(?:days?|hours?)|doctors?\s+hate\s+this|drink\s+(?:warm\s+water|lemon|garlic|turmeric)\s+to\s+(?:cure|eliminate|kill)\s+(?:cancer|virus|diabetes)|who\s+(?:secretly\s+)?confirmed\s+miracle)\b|క్యాన్సర్\s*నయమవుతుంది|షుగర్\s*పూర్తిగా\s*తగ్గుతుంది|అద్భుత\s*చిట్కా/gi,
    flagEn: 'Makes unverified miracle health or disease-cure claims without peer-reviewed evidence.',
    flagTe: 'వైద్య ఆధారాలు లేకుండా వ్యాధులను నయం చేసే అద్భుత చిట్కాలను ప్రచారం చేస్తోంది.',
  },
  {
    id: 'fake_govt_scheme',
    weight: 26,
    category: 'Policy / Subsidy Rumor',
    regex: /\b(free\s+(?:laptop|smartphone|recharge|5g\s+data|solar\s+panel|cash\s+₹\d+)\s+(?:for\s+all\s+citizens|by\s+(?:pm|govt|government))|government\s+(?:giving|distributing)\s+₹\s*\d+\s+to\s+every|new\s+rbi\s+rule\s+from\s+tomorrow|atm\s+closed\s+for\s+\d+\s+days)\b|ఉచిత\s*(?:ల్యాప్‌టాప్|మొబైల్|రీఛార్జ్)|ప్రభుత్వం\s*అందరికీ\s*డబ్బు/gi,
    flagEn: 'Claims a viral government cash handout, free gadget scheme, or sudden banking shutdown.',
    flagTe: 'ప్రభుత్వం ఉచిత డబ్బు లేదా వస్తువులు ఇస్తోందంటూ ధృవీకరించని ప్రచారం చేస్తోంది.',
  },
  {
    id: 'unattributed_authority',
    weight: 18,
    category: 'Unverified Claim',
    regex: /\b(nasa\s+confirmed|unesco\s+(?:declared|awarded|named)|harvard\s+(?:study|scientists?)\s+proved\s+today|insider\s+leaked|official\s+sources?\s+secretly|a\s+friend\s+in\s+the\s+ministry)\b|యునెస్కో\s*ప్రకటించింది|నాసా\s*నిర్ధారించింది/gi,
    flagEn: 'Cites vague or frequently spoofed authorities (UNESCO, NASA, unnamed insiders) without primary links.',
    flagTe: 'అసలు ఆధారం చూపకుండా నాసా, యునెస్కో లేదా అజ్ఞాత అధికారుల పేర్లను వాడుతోంది.',
  },
  {
    id: 'manipulated_urgency_news',
    weight: 14,
    category: 'Unverified Breaking Claim',
    regex: /\b(just\s+announced\s+minutes?\s+ago|happening\s+right\s+now|emergency\s+lockdown\s+tomorrow|currency\s+note\s+(?:banned|invalid)\s+from\s+midnight)\b|రేపటి\s*నుండి\s*లాక్‌డౌన్|అర్ధరాత్రి\s*నుండి\s*రద్దు/gi,
    flagEn: 'Alleges an abrupt high-impact breaking event requiring confirmation from established newsrooms.',
    flagTe: 'అకస్మాత్తుగా జరిగిన పెద్ద ప్రకటనగా చెబుతోంది; నమ్మదగిన వార్తా సంస్థల్లో నిర్ధారించుకోవాలి.',
  },
];

const URL_EXTRACT_RE = /\bhttps?:\/\/[^\s<>"{}|\\^`[\]]+|\b(?:bit\.ly|tinyurl\.com|t\.co|rb\.gy|is\.gd|cutt\.ly|shorturl\.at)\/[^\s]+/gi;

const SHORTENER_HOSTS = new Set([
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
]);

export function mapRiskLevel(score: number): RiskLevel {
  if (score >= 85) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 30) return 'MEDIUM';
  return 'LOW';
}

export function mapStatusColor(score: number): {
  status_color: StatusColor;
  status_description: string;
} {
  if (score >= 85) {
    return {
      status_color: 'RED',
      status_description: 'Strong evidence of malicious or fraudulent activity',
    };
  }
  if (score >= 60) {
    return {
      status_color: 'ORANGE',
      status_description: 'Multiple suspicious indicators detected',
    };
  }
  if (score >= 30) {
    return {
      status_color: 'YELLOW',
      status_description: 'Needs further verification from trusted sources',
    };
  }
  return {
    status_color: 'GREEN',
    status_description: 'No significant warning indicators found',
  };
}

export function analyzeTextRules(text: string, mode: 'message' | 'news'): RuleAssessment {
  const isTelugu = TELUGU_SCRIPT_RE.test(text);
  const rules = mode === 'message' ? MESSAGE_RULES : NEWS_RULES;

  let score = 0;
  const redFlags: string[] = [];
  const highlightedTerms = new Set<string>();
  const categoryWeights = new Map<string, number>();

  const isGenuineBankOtpStyle =
    mode === 'message' &&
    /\b\d{4,8}\b/.test(text) &&
    /\b(do\s+not\s+share|never\s+share|don'?t\s+share|valid\s+for\s+\d+\s*(?:min|sec))/i.test(text) &&
    !/\b(share\s+(?:your\s+|this\s+)?otp|send\s+(?:me\s+|your\s+)?otp|enter\s+(?:your\s+)?otp|provide\s+(?:your\s+)?(?:bank\s+)?otp|click\s+(?:this|the|here|below)|kyc\s+(?:expired|blocked|suspended|update))\b/i.test(text) &&
    !URL_EXTRACT_RE.test(text);

  for (const rule of rules) {
    if (isGenuineBankOtpStyle && rule.id === 'otp_pin_request') {
      continue;
    }
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      score += rule.weight;
      redFlags.push(isTelugu ? rule.flagTe : rule.flagEn);
      categoryWeights.set(rule.category, (categoryWeights.get(rule.category) ?? 0) + rule.weight);
      for (const m of matches.slice(0, 4)) {
        const cleaned = m.trim();
        if (cleaned.length >= 2) highlightedTerms.add(cleaned);
      }
    }
  }

  // Extract embedded URLs and check for shorteners / suspicious patterns
  const embeddedUrls = Array.from(new Set(text.match(URL_EXTRACT_RE) ?? []));
  if (embeddedUrls.length > 0) {
    for (const rawUrl of embeddedUrls) {
      highlightedTerms.add(rawUrl);
      try {
        const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
        const host = parsed.hostname.toLowerCase();
        if (SHORTENER_HOSTS.has(host)) {
          score += 20;
          redFlags.push(
            isTelugu
              ? `అసలు వెబ్‌సైట్‌ను దాచే షార్ట్ లింక్ (${host}) ఇందులో ఉంది.`
              : `Contains a shortened URL (${host}) that hides the true destination.`
          );
          categoryWeights.set('Phishing Link', (categoryWeights.get('Phishing Link') ?? 0) + 20);
        } else if (parsed.protocol === 'http:' || /\.(xyz|top|click|tk|ml|gq|cf|buzz|loan|zip)$/i.test(host)) {
          score += 18;
          redFlags.push(
            isTelugu
              ? `అనుమానాస్పద డొమైన్ లేదా అసురక్షిత లింక్ (${host}) గుర్తించబడింది.`
              : `Contains an unencrypted or high-risk domain link (${host}).`
          );
          categoryWeights.set('Phishing Link', (categoryWeights.get('Phishing Link') ?? 0) + 18);
        }
      } catch {
        score += 10;
      }
    }
  }

  // Tone heuristics: excessive exclamation marks or ALL CAPS shouting
  const exclamations = (text.match(/!/g) ?? []).length;
  if (exclamations >= 3) {
    score += 8;
    redFlags.push(
      isTelugu
        ? 'అధిక ఆశ్చర్యార్థకాలతో అత్యవసర భావనను సృష్టిస్తోంది.'
        : 'Uses excessive exclamation marks typical of emotional manipulation.'
    );
  }

  const words = text.split(/\s+/).filter((w) => w.length >= 4 && /^[A-Za-z]+$/.test(w));
  const capsWords = words.filter((w) => w === w.toUpperCase());
  if (words.length >= 5 && capsWords.length / words.length >= 0.35) {
    score += 8;
    redFlags.push(
      isTelugu
        ? 'భయం లేదా ఆతురత కలిగించేలా అధిక క్యాపిటల్ అక్షరాలు వాడారు.'
        : 'Heavy use of ALL-CAPS phrasing intended to trigger panic or urgency.'
    );
  }

  // News-specific: check if a long news claim lacks any verifiable attribution or source URL
  if (mode === 'news' && score >= 14 && embeddedUrls.length === 0 && !/\b(reuters|ap news|bbc|the hindu|pti|pib|who\.int|gov\.in)\b/i.test(text)) {
    score += 10;
    redFlags.push(
      isTelugu
        ? 'నమ్మదగిన వార్తా సంస్థ లేదా అధికారిక మూలం ప్రస్తావించబడలేదు.'
        : 'No verifiable primary source or accredited newsroom attribution provided.'
    );
  }

  score = Math.min(98, Math.max(4, score));
  if (redFlags.length === 0) {
    score = Math.min(14, score);
  }

  // Determine top category
  let topCategory = mode === 'news' ? 'Unverified Information' : 'General Communication';
  let bestWeight = 0;
  for (const [cat, weight] of categoryWeights.entries()) {
    if (weight > bestWeight) {
      bestWeight = weight;
      topCategory = cat;
    }
  }
  if (redFlags.length === 0) {
    topCategory = 'Legitimate / Low-Risk Content';
  }

  let verdict: Verdict = 'LIKELY_SAFE';
  if (mode === 'news') {
    if (score >= 65) verdict = 'FAKE_NEWS';
    else if (score >= 30) verdict = 'SUSPICIOUS';
    else verdict = 'LIKELY_SAFE';
  } else {
    if (score >= 60) verdict = 'SCAM';
    else if (score >= 30) verdict = 'SUSPICIOUS';
    else verdict = 'LIKELY_SAFE';
  }

  let summary: string;
  let explanation: string;
  let recommended_action: string;

  if (isTelugu) {
    if (verdict === 'SCAM') {
      summary = 'ఈ సందేశంలో మోసానికి సంబంధించిన బలమైన సంకేతాలు గుర్తించబడ్డాయి.';
      explanation = `ఈ సందేశం ${redFlags.length} ప్రధాన హెచ్చరిక సంకేతాలను చూపుతోంది. అత్యవసర ఒత్తిడి, లింక్‌లు లేదా ఓటీపీ/బ్యాంక్ వివరాల అభ్యర్థనలు సాధారణంగా ఆన్‌లైన్ మోసాలలో కనిపిస్తాయి.`;
      recommended_action = 'ఈ సందేశానికి స్పందించకండి, లింక్‌లు క్లిక్ చేయకండి మరియు ఓటీపీ లేదా పిన్ ఎవరికీ చెప్పకండి. మోసానికి గురైతే 1930కు కాల్ చేయండి.';
    } else if (verdict === 'FAKE_NEWS') {
      summary = 'ఈ వార్తలో తప్పుడు సమాచారం లేదా ఆధారం లేని ప్రచార సంకేతాలు ఉన్నాయి.';
      explanation = 'సంచలనాత్మక వాదనలు, ఫార్వర్డ్ ఒత్తిడి లేదా నమ్మదగిన మూలాలు లేకపోవడం తప్పుడు వార్తల లక్షణాలు. దీనిని నిజమని నమ్మే ముందు అధికారిక వార్తా సంస్థల్లో నిర్ధారించుకోండి.';
      recommended_action = 'అధికారిక ప్రభుత్వ వెబ్‌సైట్లు లేదా ప్రముఖ వార్తా సంస్థల్లో ధృవీకరించే వరకు దీనిని ఇతరులకు ఫార్వర్డ్ చేయకండి.';
    } else if (verdict === 'SUSPICIOUS') {
      summary = 'ఈ కంటెంట్‌లో కొన్ని అనుమానాస్పద సంకేతాలు ఉన్నాయి; మరింత ధృవీకరణ అవసరం.';
      explanation = 'ఇందులో కొన్ని హెచ్చరిక పదాలు లేదా ధృవీకరించని అంశాలు కనిపిస్తున్నాయి. పూర్తి నిర్ధారణ కోసం విశ్వసనీయ అధికారిక మూలాలతో సరిచూసుకోండి.';
      recommended_action = 'ఎలాంటి లింక్‌ను తెరవకుండా అధికారిక వెబ్‌సైట్ లేదా హెల్ప్‌లైన్ ద్వారా సమాచారాన్ని సరిచూసుకోండి.';
    } else {
      summary = 'ప్రస్తుత నియమాల ప్రకారం ఇందులో ప్రధాన మోసపూరిత సంకేతాలు కనిపించలేదు.';
      explanation = 'ఈ సందేశంలో ఓటీపీ అభ్యర్థనలు, అనుమానాస్పద లింక్‌లు లేదా బెదిరింపు పదాలు గుర్తించబడలేదు. అయినప్పటికీ తెలియని వ్యక్తులతో వ్యక్తిగత వివరాలు పంచుకునే ముందు జాగ్రత్త వహించండి.';
      recommended_action = 'సాధారణ జాగ్రత్తలు పాటిస్తూ, అనుమానం ఉంటే పంపిన వారిని నేరుగా సంప్రదించి నిర్ధారించుకోండి.';
    }
  } else {
    if (verdict === 'SCAM') {
      summary = 'Multiple high-risk fraud indicators were detected in this message.';
      explanation = `Our rule-based analyzer flagged ${redFlags.length} warning indicator(s) commonly used in social engineering and financial scams. Legitimate banks, government bodies, and employers never ask for OTPs, UPI PINs, or upfront fees over chat or SMS.`;
      recommended_action = 'Do not reply, click any links, or share OTPs/PINs; block the sender and verify independently via the official app or helpline (India: 1930).';
    } else if (verdict === 'FAKE_NEWS') {
      summary = 'This claim exhibits strong misinformation patterns and lacks credible verification.';
      explanation = 'The text relies on sensational phrasing, chain-forwarding tactics, or unverified claims without primary citations. Always cross-check high-impact headlines against established newsrooms and independent fact-checkers.';
      recommended_action = 'Do not forward this claim until you verify it through trusted news outlets or fact-checking portals like PIB Fact Check or Alt News.';
    } else if (verdict === 'SUSPICIOUS') {
      summary = 'Some warning indicators were detected; independent verification is advised.';
      explanation = 'The content contains patterns that warrant caution or lacks verifiable primary sources. Because automated checks cannot verify every context, confirm the claim through an official channel before acting.';
      recommended_action = 'Verify the sender or claim directly through an official website or trusted news outlet before taking action.';
    } else {
      summary = 'No significant scam or misinformation indicators were detected by our rules.';
      explanation = 'The text does not contain common urgency tactics, credential requests, suspicious links, or chain-misinformation patterns. Automated checks are assistive and cannot guarantee safety if the sender is unknown.';
      recommended_action = 'Proceed with normal caution and avoid sharing sensitive personal or financial details with unverified contacts.';
    }
  }

  return {
    rule_score: score,
    verdict,
    category: topCategory,
    red_flags: redFlags,
    highlighted_terms: Array.from(highlightedTerms),
    summary,
    explanation,
    recommended_action,
    embedded_urls: embeddedUrls,
    is_telugu: isTelugu,
  };
}
