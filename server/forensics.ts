import type { OtpForensicCheck, OtpForensicReport } from './types.ts';

export interface OfficialEntityProfile {
  name: string;
  category: 'bank' | 'upi' | 'govt' | 'brand';
  aliases: string[];
  officialDomains: string[];
  dltHeaders: string[];
  officialHelpline?: string;
}

/**
 * Verified official domains and regulated TRAI DLT 6-character sender entity IDs
 * for major Indian banks, UPI apps, government portals, and global brands.
 */
export const OFFICIAL_ENTITY_REGISTRY: OfficialEntityProfile[] = [
  {
    name: 'State Bank of India (SBI)',
    category: 'bank',
    aliases: ['sbi', 'state bank of india', 'onlinesbi', 'yono', 'sbi card', 'sbicard'],
    officialDomains: ['onlinesbi.sbi', 'sbi.bank.in', 'sbi.co.in', 'sbicard.com', 'sbiyono.sbi'],
    dltHeaders: ['SBIINB', 'SBIPSG', 'CBSSBI', 'SBICRD', 'SBIBNK', 'SBIUPI', 'YONOSB'],
    officialHelpline: '1800 1234 / 1800 2100',
  },
  {
    name: 'HDFC Bank',
    category: 'bank',
    aliases: ['hdfc', 'hdfc bank', 'hdfcbank'],
    officialDomains: ['hdfcbank.com', 'hdfcbank.bank.in', 'netbanking.hdfcbank.com'],
    dltHeaders: ['HDFCBK', 'HDFCCC', 'HDFCBN', 'HDFCLN'],
    officialHelpline: '1800 1600 / 1800 2600',
  },
  {
    name: 'ICICI Bank',
    category: 'bank',
    aliases: ['icici', 'icici bank', 'icicibank', 'imobile'],
    officialDomains: ['icicibank.com', 'icicibank.bank.in'],
    dltHeaders: ['ICICIB', 'ICICIT', 'ICICIC'],
    officialHelpline: '1800 1080',
  },
  {
    name: 'Axis Bank',
    category: 'bank',
    aliases: ['axis', 'axis bank', 'axisbank'],
    officialDomains: ['axisbank.com', 'axisbank.bank.in'],
    dltHeaders: ['AXISBK', 'AXISCC', 'AXISBN'],
    officialHelpline: '1860 419 5555',
  },
  {
    name: 'Kotak Mahindra Bank',
    category: 'bank',
    aliases: ['kotak', 'kotak bank', 'kotak mahindra', 'kotak811'],
    officialDomains: ['kotak.com', 'kotakbank.com', 'kotak.bank.in'],
    dltHeaders: ['KOTAKB', 'KOTAKC', 'KTKBNK'],
    officialHelpline: '1860 266 2666',
  },
  {
    name: 'Punjab National Bank (PNB)',
    category: 'bank',
    aliases: ['pnb', 'punjab national bank', 'pnb one'],
    officialDomains: ['pnbindia.in', 'pnb.bank.in', 'netpnb.com'],
    dltHeaders: ['PNBSMS', 'PNBBNK', 'PNBCRD'],
    officialHelpline: '1800 1800 / 1800 2021',
  },
  {
    name: 'Canara Bank',
    category: 'bank',
    aliases: ['canara', 'canara bank'],
    officialDomains: ['canarabank.com', 'canarabank.bank.in'],
    dltHeaders: ['CANBNK', 'CANARA'],
    officialHelpline: '1800 1030',
  },
  {
    name: 'Bank of Baroda (BoB)',
    category: 'bank',
    aliases: ['bank of baroda', 'bob world', 'bobcard'],
    officialDomains: ['bankofbaroda.in', 'bankofbaroda.bank.in', 'bobworld.com'],
    dltHeaders: ['BOBSMS', 'BOBTXN', 'BOBCRD'],
    officialHelpline: '1800 5700',
  },
  {
    name: 'Union Bank of India',
    category: 'bank',
    aliases: ['union bank', 'union bank of india'],
    officialDomains: ['unionbankofindia.co.in', 'unionbankofindia.bank.in'],
    dltHeaders: ['UNIONB', 'UBISMS'],
    officialHelpline: '1800 22 2244',
  },
  {
    name: 'IndusInd Bank',
    category: 'bank',
    aliases: ['indusind', 'indusind bank'],
    officialDomains: ['indusind.com', 'indusind.bank.in'],
    dltHeaders: ['INDUSB', 'INDUSM'],
    officialHelpline: '1860 267 7777',
  },
  {
    name: 'IDFC FIRST Bank',
    category: 'bank',
    aliases: ['idfc', 'idfc first', 'idfc bank'],
    officialDomains: ['idfcfirstbank.com', 'idfcfirstbank.bank.in'],
    dltHeaders: ['IDFCFB', 'IDFCBK'],
    officialHelpline: '1800 10 888',
  },
  {
    name: 'Yes Bank',
    category: 'bank',
    aliases: ['yes bank', 'yesbank'],
    officialDomains: ['yesbank.in', 'yesbank.bank.in'],
    dltHeaders: ['YESBNK', 'YESCRD'],
    officialHelpline: '1800 1200',
  },
  {
    name: 'Paytm / Paytm Payments Bank',
    category: 'upi',
    aliases: ['paytm', 'paytm upi'],
    officialDomains: ['paytm.com', 'paytmbank.com'],
    dltHeaders: ['PAYTMB', 'IPAYTM', 'PYTMUP'],
  },
  {
    name: 'PhonePe',
    category: 'upi',
    aliases: ['phonepe', 'phone pe'],
    officialDomains: ['phonepe.com'],
    dltHeaders: ['PHONPE', 'PHNEPE'],
  },
  {
    name: 'Google Pay (GPay)',
    category: 'upi',
    aliases: ['google pay', 'gpay', 'googlepay'],
    officialDomains: ['pay.google.com', 'google.com'],
    dltHeaders: ['GPAYIN', 'GOOGLE', 'GOOGLP'],
  },
  {
    name: 'NPCI / BHIM UPI',
    category: 'upi',
    aliases: ['npci', 'bhim', 'bhim upi'],
    officialDomains: ['npci.org.in', 'bhimupi.org.in'],
    dltHeaders: ['NPCIUP', 'BHIMUP'],
  },
  {
    name: 'Reserve Bank of India (RBI)',
    category: 'govt',
    aliases: ['rbi', 'reserve bank of india'],
    officialDomains: ['rbi.org.in', 'rbikehtahai.rbi.org.in'],
    dltHeaders: ['RBISAY', 'RBIGOV'],
  },
  {
    name: 'UIDAI / Aadhaar',
    category: 'govt',
    aliases: ['uidai', 'aadhaar', 'aadhar', 'myaadhaar'],
    officialDomains: ['uidai.gov.in', 'myaadhaar.uidai.gov.in'],
    dltHeaders: ['UIDAIA', 'AADHAR'],
    officialHelpline: '1947',
  },
  {
    name: 'Income Tax Department (India)',
    category: 'govt',
    aliases: ['income tax', 'incometax', 'itr refund', 'pan card'],
    officialDomains: ['incometax.gov.in', 'incometaxindia.gov.in'],
    dltHeaders: ['INCOMT', 'ITDCPC', 'ITDEFL'],
  },
  {
    name: 'EPFO (Provident Fund)',
    category: 'govt',
    aliases: ['epfo', 'uan', 'provident fund'],
    officialDomains: ['epfindia.gov.in', 'unifiedportal-mem.epfindia.gov.in'],
    dltHeaders: ['EPFOHO', 'EPFOIN'],
  },
  {
    name: 'India Post',
    category: 'govt',
    aliases: ['india post', 'indiapost', 'speed post'],
    officialDomains: ['indiapost.gov.in', 'ippbonline.com'],
    dltHeaders: ['INDPST', 'IPPBNK'],
  },
  {
    name: 'IRCTC',
    category: 'govt',
    aliases: ['irctc', 'indian railways'],
    officialDomains: ['irctc.co.in'],
    dltHeaders: ['IRCTCI', 'IRCTCR'],
  },
  {
    name: 'Amazon',
    category: 'brand',
    aliases: ['amazon', 'amazon pay', 'amazon.in'],
    officialDomains: ['amazon.com', 'amazon.in', 'amzn.to'],
    dltHeaders: ['AMAZON', 'AZINOT', 'AMZNIN'],
  },
  {
    name: 'Flipkart',
    category: 'brand',
    aliases: ['flipkart'],
    officialDomains: ['flipkart.com'],
    dltHeaders: ['FLPKRT', 'FLIPKT'],
  },
  {
    name: 'Google',
    category: 'brand',
    aliases: ['google', 'gmail'],
    officialDomains: ['google.com', 'google.co.in', 'accounts.google.com'],
    dltHeaders: ['GOOGLE', 'GGLVER'],
  },
  {
    name: 'PayPal',
    category: 'brand',
    aliases: ['paypal'],
    officialDomains: ['paypal.com'],
    dltHeaders: ['PAYPAL'],
  },
  {
    name: 'Microsoft',
    category: 'brand',
    aliases: ['microsoft', 'outlook', 'office 365'],
    officialDomains: ['microsoft.com', 'live.com', 'outlook.com'],
    dltHeaders: ['MSFTIN', 'MSAUTH'],
  },
  {
    name: 'Apple',
    category: 'brand',
    aliases: ['apple', 'icloud', 'apple id'],
    officialDomains: ['apple.com', 'icloud.com'],
    dltHeaders: ['APPLEI', 'APPLE'],
  },
  {
    name: 'WhatsApp',
    category: 'brand',
    aliases: ['whatsapp'],
    officialDomains: ['whatsapp.com', 'wa.me'],
    dltHeaders: ['WHTSAP', 'WAPPIN'],
  },
  {
    name: 'Netflix',
    category: 'brand',
    aliases: ['netflix'],
    officialDomains: ['netflix.com'],
    dltHeaders: ['NTFLIX'],
  },
];

export function matchHostnameToOfficialEntity(hostname: string): {
  entity: OfficialEntityProfile;
  isOfficial: boolean;
} | null {
  const cleanHost = hostname.toLowerCase().replace(/^www\./, '');
  for (const entity of OFFICIAL_ENTITY_REGISTRY) {
    const isOfficial = entity.officialDomains.some(
      (d) => cleanHost === d || cleanHost.endsWith(`.${d}`)
    );
    if (isOfficial) {
      return { entity, isOfficial: true };
    }
  }
  return null;
}

export function detectClaimedEntityFromText(text: string): OfficialEntityProfile | null {
  const lower = text.toLowerCase();
  for (const entity of OFFICIAL_ENTITY_REGISTRY) {
    for (const alias of entity.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(lower)) {
        return entity;
      }
    }
  }
  return null;
}

export function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/\bhttps?:\/\/[^\s<>"{}|\\^`[\]]+/gi) || [];
  const bareDomains =
    text.match(/\b(?:[a-z0-9-]+\.)+(?:xyz|top|click|loan|tk|ml|ga|cf|gq|in|com|org|net|sbi|gov\.in|co\.in)(?:\/[^\s<>"{}|\\^`[\]]*)?/gi) ||
    [];
  const combined = new Set<string>();
  for (const u of matches) {
    combined.add(u.replace(/[.,!?;:)]+$/, ''));
  }
  for (const d of bareDomains) {
    const clean = d.replace(/[.,!?;:)]+$/, '');
    // Skip email addresses like user@domain.com
    const idx = text.indexOf(clean);
    if (idx > 0 && text[idx - 1] === '@') continue;
    const alreadyCovered = Array.from(combined).some((full) =>
      full.toLowerCase().includes(clean.toLowerCase())
    );
    if (!alreadyCovered) {
      combined.add(`https://${clean}`);
    }
  }
  return Array.from(combined).slice(0, 8);
}

/**
 * Inspects a message + optional SMS Sender ID (DLT header or mobile number)
 * down to every small detail to determine whether an OTP / bank SMS aligns with
 * direct official bank server generation or shows fake / spoofed / spam indicators.
 */
export function analyzeBankOtpForensics(
  text: string,
  rawSenderId?: string
): { report: OtpForensicReport; forensicRiskFloor: number; forensicRiskCap: number | null; extraFlags: string[] } {
  const trimmed = text.trim();
  const senderId = rawSenderId?.trim() || null;

  const hasOtpMention =
    /\b(?:otp|one[\s-]?time[\s-]?password|verification\s*code|auth(?:entication)?\s*code|mpin|upi\s*pin|cvv)\b|ఓటీపీ|ఒటిపి/i.test(
      trimmed
    );
  const hasBankContext =
    /\b(?:bank|a\/c|acct|account|debit|credit\s*card|netbanking|upi|neft|imps|rtgs|kyc|yono|txn|transaction|inr|rs\.?|₹)\b|బ్యాంక్|ఖాతా|కేవైసీ/i.test(
      trimmed
    );
  const claimedEntity = detectClaimedEntityFromText(trimmed);
  const isBankOrPaymentEntity =
    claimedEntity?.category === 'bank' ||
    claimedEntity?.category === 'upi' ||
    claimedEntity?.category === 'govt';

  const isOtpOrBankMessage = Boolean(
    hasOtpMention || (hasBankContext && (isBankOrPaymentEntity || Boolean(senderId)))
  );

  const verificationBoundaryNote =
    'Forensic accuracy note: AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM checks TRAI DLT sender-header structure, official bank domain registries, embedded URLs/callback numbers, and official bank OTP templates. Because web apps cannot read private telecom SS7 routing directly, always confirm the SMS sender header inside your phone Messages app matches the bank’s registered 6-letter DLT code.';

  if (!isOtpOrBankMessage) {
    return {
      report: {
        is_otp_or_bank_message: false,
        authenticity_verdict: 'NOT_BANK_OTP',
        claimed_bank: claimedEntity?.name ?? null,
        sender_id_checked: senderId,
        sender_header_status: 'NOT_PROVIDED',
        official_bank_domains: claimedEntity?.officialDomains ?? [],
        official_dlt_headers: claimedEntity?.dltHeaders ?? [],
        embedded_links_found: [],
        callback_numbers_found: [],
        detail_checks: [],
        summary: 'Message does not appear to be a bank OTP or banking authentication SMS.',
        verification_boundary_note: verificationBoundaryNote,
      },
      forensicRiskFloor: 0,
      forensicRiskCap: null,
      extraFlags: [],
    };
  }

  const checks: OtpForensicCheck[] = [];
  const extraFlags: string[] = [];
  let failCount = 0;
  let warnCount = 0;
  let passCount = 0;

  // 1. Check SMS Sender ID / TRAI DLT Header (if provided)
  let senderStatus: OtpForensicReport['sender_header_status'] = 'NOT_PROVIDED';
  if (senderId) {
    const compact = senderId.replace(/[\s()]/g, '');
    const isPersonalPhone =
      /^(?:\+?91)?[6-9]\d{9}$/.test(compact.replace(/-/g, '')) ||
      /^\+\d{10,15}$/.test(compact.replace(/-/g, '')) ||
      /^\d{10,12}$/.test(compact.replace(/-/g, ''));

    // TRAI DLT format: e.g. AX-SBIINB-S, VM-HDFCBK, AD-ICICIB-T, or bare 6-char entity ID SBIINB
    const dltMatch = compact
      .toUpperCase()
      .match(/^(?:([A-Z]{2})-)?([A-Z0-9]{6})(?:-([STPG]))?$/);

    if (isPersonalPhone) {
      senderStatus = 'PERSONAL_MOBILE_FAKE';
      failCount += 2;
      const msg = `Sender "${senderId}" is a regular 10-digit mobile/phone number. Official bank servers NEVER send OTPs from personal mobile numbers — this is FAKE / SPAM.`;
      checks.push({ label: 'SMS Sender Header (Direct Bank Server Check)', status: 'FAIL', detail: msg });
      extraFlags.push(msg);
    } else if (dltMatch) {
      const entityCode = dltMatch[2];
      const suffix = dltMatch[3];
      // Find which entity owns this DLT header
      const matchedOwner = OFFICIAL_ENTITY_REGISTRY.find((e) => e.dltHeaders.includes(entityCode));

      if (claimedEntity && claimedEntity.dltHeaders.includes(entityCode)) {
        senderStatus = 'OFFICIAL_DLT_MATCH';
        passCount += 2;
        checks.push({
          label: 'SMS Sender Header (Direct Bank Server Check)',
          status: 'PASS',
          detail: `Sender "${senderId.toUpperCase()}" matches ${claimedEntity.name}'s registered TRAI DLT entity code (${entityCode})${suffix === 'S' || suffix === 'T' ? ' with official Service/Transactional suffix' : ''}.`,
        });
      } else if (claimedEntity && matchedOwner && matchedOwner.name !== claimedEntity.name) {
        senderStatus = 'UNOFFICIAL_OR_SUSPICIOUS';
        failCount += 2;
        const msg = `Sender DLT code "${entityCode}" belongs to ${matchedOwner.name}, NOT ${claimedEntity.name} mentioned in the message — strong spoofing indicator.`;
        checks.push({ label: 'SMS Sender Header (Direct Bank Server Check)', status: 'FAIL', detail: msg });
        extraFlags.push(msg);
      } else if (claimedEntity && claimedEntity.dltHeaders.length > 0) {
        senderStatus = 'UNOFFICIAL_OR_SUSPICIOUS';
        failCount += 1;
        const msg = `Sender code "${entityCode}" does not match ${claimedEntity.name}'s known official DLT headers (${claimedEntity.dltHeaders.slice(0, 4).join(', ')}).`;
        checks.push({ label: 'SMS Sender Header (Direct Bank Server Check)', status: 'FAIL', detail: msg });
        extraFlags.push(msg);
      } else if (matchedOwner) {
        senderStatus = 'OFFICIAL_DLT_MATCH';
        passCount += 2;
        checks.push({
          label: 'SMS Sender Header (Direct Bank Server Check)',
          status: 'PASS',
          detail: `Sender "${senderId.toUpperCase()}" matches registered DLT header (${entityCode}) for ${matchedOwner.name}.`,
        });
      } else {
        senderStatus = 'VALID_DLT_FORMAT_UNCONFIRMED';
        warnCount += 1;
        checks.push({
          label: 'SMS Sender Header (Direct Bank Server Check)',
          status: 'WARN',
          detail: `Sender "${senderId.toUpperCase()}" follows TRAI DLT 6-character format (${entityCode}), but is not in our verified bank registry — confirm it against your bank's official website.`,
        });
      }
    } else {
      senderStatus = 'UNOFFICIAL_OR_SUSPICIOUS';
      failCount += 1;
      const msg = `Sender "${senderId}" does not match India's regulated TRAI DLT bank SMS format (e.g., AX-SBIINB-S or VM-HDFCBK).`;
      checks.push({ label: 'SMS Sender Header (Direct Bank Server Check)', status: 'FAIL', detail: msg });
      extraFlags.push(msg);
    }
  } else {
    checks.push({
      label: 'SMS Sender Header (Direct Bank Server Check)',
      status: 'WARN',
      detail: claimedEntity?.dltHeaders.length
        ? `No Sender ID provided. Check your phone's SMS header — genuine ${claimedEntity.name} OTPs arrive from official DLT codes like ${claimedEntity.dltHeaders.slice(0, 4).join(', ')} (never a 10-digit mobile number).`
        : 'No SMS Sender ID provided. Verify in your Messages app that the sender is a 6-character DLT bank code (e.g., AX-SBIINB-S), never a 10-digit mobile number.',
    });
  }

  // 2. Embedded Links & Official Domain Audit (Genuine bank OTPs NEVER contain phishing/external links)
  const urlsFound = extractUrlsFromText(trimmed);
  const embeddedLinks: OtpForensicReport['embedded_links_found'] = [];
  let hasUnofficialLink = false;

  for (const rawUrl of urlsFound) {
    try {
      const parsed = new URL(rawUrl);
      const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
      const officialMatch = matchHostnameToOfficialEntity(hostname);
      const belongsToClaimed = claimedEntity
        ? claimedEntity.officialDomains.some((d) => hostname === d || hostname.endsWith(`.${d}`))
        : Boolean(officialMatch?.isOfficial);

      embeddedLinks.push({
        url: rawUrl,
        hostname,
        is_official_bank_domain: belongsToClaimed,
      });
      if (!belongsToClaimed) {
        hasUnofficialLink = true;
      }
    } catch {
      // ignore unparseable fragment
    }
  }

  if (embeddedLinks.length > 0 && hasUnofficialLink) {
    failCount += 2;
    const badDomains = embeddedLinks
      .filter((l) => !l.is_official_bank_domain)
      .map((l) => l.hostname)
      .join(', ');
    const officialHint = claimedEntity?.officialDomains.length
      ? ` Official ${claimedEntity.name} domain(s): ${claimedEntity.officialDomains.join(', ')}.`
      : '';
    const msg = `Contains unofficial link domain(s) (${badDomains}). Direct bank OTP servers NEVER send non-official links to click or verify.${officialHint}`;
    checks.push({ label: 'Embedded Links vs Official Bank Website', status: 'FAIL', detail: msg });
    extraFlags.push(msg);
  } else if (embeddedLinks.length > 0 && hasOtpMention) {
    warnCount += 1;
    checks.push({
      label: 'Embedded Links vs Official Bank Website',
      status: 'WARN',
      detail: `Contains link (${embeddedLinks[0].hostname}). Even when a domain looks official, genuine bank OTP SMS messages rarely include clickable links — open your official banking app directly instead.`,
    });
  } else {
    passCount += 1;
    checks.push({
      label: 'Embedded Links vs Official Bank Website',
      status: 'PASS',
      detail: 'No suspicious or unofficial clickable links found inside this OTP message (consistent with direct bank server OTP templates).',
    });
  }

  // 3. OTP Sharing / Credential Demand vs "Do Not Share" Security Warning
  const asksToShareOrEnter =
    /\b(?:share|send|reply|forward|provide|tell|give|enter|submit|update|confirm)\b.{0,30}\b(?:otp|pin|cvv|password|kyc|pan|aadhaar)\b|ఓటీపీ\s*(?:ఇవ్వండి|షేర్\s*చేయండి|చెప్పండి|అప్‌డేట్)/i.test(
      trimmed
    );
  const hasDoNotShareWarning =
    /\b(?:do\s*not|don'?t|never)\s*share\b.{0,35}\b(?:otp|code|pin|anyone|bank|staff)\b|\bvalid\s*for\s*\d+\s*(?:min|sec)\b|ఎవరితోనూ\s*షేర్\s*చేయకండి/i.test(
      trimmed
    );

  if (asksToShareOrEnter && !hasDoNotShareWarning) {
    failCount += 2;
    const msg =
      'Asks you to share, reply with, or enter an OTP/PIN/KYC detail. Direct bank servers NEVER ask you to share an OTP or submit it via a link.';
    checks.push({ label: 'OTP Sharing & Credential Request Audit', status: 'FAIL', detail: msg });
    extraFlags.push(msg);
  } else if (hasDoNotShareWarning) {
    passCount += 1;
    checks.push({
      label: 'OTP Sharing & Credential Request Audit',
      status: 'PASS',
      detail: 'Includes standard bank safety wording ("do not share" / short validity window) and does not ask you to reveal credentials.',
    });
  } else {
    warnCount += 1;
    checks.push({
      label: 'OTP Sharing & Credential Request Audit',
      status: 'WARN',
      detail: 'Does not include the standard bank "Do not share this OTP with anyone" safety warning. Only use an OTP if you personally initiated the login or payment.',
    });
  }

  // 4. Personal Callback Phone Number Audit
  const mobileMatches = trimmed.match(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g) || [];
  const callbackNumbers = Array.from(new Set(mobileMatches.map((m) => m.trim())));
  const hasCallPrompt = /\b(?:call|contact|helpline|customer\s*care|whatsapp|dial)\b/i.test(trimmed);

  if (callbackNumbers.length > 0) {
    failCount += 2;
    const msg = `Embeds a 10-digit personal mobile number (${callbackNumbers.join(', ')})${hasCallPrompt ? ' as a callback/support number' : ''}. Official bank servers only list official 1800 toll-free helplines, never personal mobile numbers.`;
    checks.push({ label: 'Callback Number & Helpline Check', status: 'FAIL', detail: msg });
    extraFlags.push(msg);
  } else {
    passCount += 1;
    checks.push({
      label: 'Callback Number & Helpline Check',
      status: 'PASS',
      detail: 'No personal 10-digit mobile callback numbers embedded in the SMS.',
    });
  }

  // 5. Urgency / KYC Suspension / Account Block Threat Audit
  const hasFearOrKycThreat =
    /\b(?:kyc\s*(?:expired|suspended|pending|blocked|update)|account\s*(?:will\s*be\s*)?(?:blocked|suspended|frozen|deactivated|closed)|within\s*\d+\s*(?:min|hour|hr)|immediately|urgent|prize|lottery|lucky\s*draw|won\s*(?:rs|₹|\$))\b|అత్యవసరం|ఖాతా\s*బ్లాక్|లాటరీ/i.test(
      trimmed
    );

  if (hasFearOrKycThreat) {
    failCount += 2;
    const msg =
      'Uses urgency, KYC-expiry, account-suspension threats, or prize lures. Direct bank OTP servers only confirm transactions you triggered — they never send panic threats.';
    checks.push({ label: 'Urgency, Fear & KYC Threat Patterns', status: 'FAIL', detail: msg });
    extraFlags.push(msg);
  } else {
    passCount += 1;
    checks.push({
      label: 'Urgency, Fear & KYC Threat Patterns',
      status: 'PASS',
      detail: 'No fear tactics, account-freeze countdowns, KYC suspension threats, or lottery lures detected.',
    });
  }

  // 6. Transaction & OTP Code Structure Micro-Check
  const hasOtpDigits = /\b\d{4,8}\b/.test(trimmed);
  const hasMaskedAcctOrTxn =
    /\b(?:a\/c|acct|account|card)\s*(?:no\.?|ending|xx+|\*+)\s*[x*\d]{2,6}\b|\b(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d{1,2})?\b|\b(?:login|upi|debit|purchase|transfer|payment)\b/i.test(
      trimmed
    );
  const hasSuspiciousUnicode = /[\u200B-\u200D\uFEFF]/.test(trimmed);

  if (hasSuspiciousUnicode) {
    failCount += 1;
    const msg = 'Contains invisible zero-width Unicode characters commonly used to evade spam filters.';
    checks.push({ label: 'OTP Code & Character Integrity Check', status: 'FAIL', detail: msg });
    extraFlags.push(msg);
  } else if (hasOtpDigits && hasMaskedAcctOrTxn) {
    passCount += 1;
    checks.push({
      label: 'OTP Code & Character Integrity Check',
      status: 'PASS',
      detail: 'Contains a numeric 4–8 digit OTP along with structured transaction/account context and clean character encoding.',
    });
  } else if (hasOtpMention && !hasOtpDigits) {
    warnCount += 1;
    checks.push({
      label: 'OTP Code & Character Integrity Check',
      status: 'WARN',
      detail: 'Mentions "OTP" without containing an actual 4–8 digit verification code — typical of phishing messages trying to collect your OTP rather than deliver one.',
    });
  } else {
    checks.push({
      label: 'OTP Code & Character Integrity Check',
      status: 'WARN',
      detail: 'Standard transaction metadata (masked account/card number or merchant amount) is incomplete; confirm you initiated this request.',
    });
    warnCount += 1;
  }

  // Determine overall forensic authenticity verdict
  let authenticityVerdict: OtpForensicReport['authenticity_verdict'];
  let summary: string;
  let forensicRiskFloor = 0;
  let forensicRiskCap: number | null = null;

  if (failCount >= 1) {
    authenticityVerdict = 'FAKE_SPAM_NOT_OFFICIAL_BANK';
    forensicRiskFloor = failCount >= 3 ? 88 : 74;
    summary = `FALSE / SPAM — This message failed ${failCount} official bank-server forensic check(s) and does NOT match an authentic direct bank OTP. Do not click any link, call any listed number, or share any OTP.`;
  } else if (
    (senderStatus === 'OFFICIAL_DLT_MATCH' || (senderStatus === 'NOT_PROVIDED' && passCount >= 4)) &&
    warnCount <= 1 &&
    hasOtpDigits
  ) {
    authenticityVerdict = 'LIKELY_OFFICIAL_BANK_OTP';
    forensicRiskCap = senderStatus === 'OFFICIAL_DLT_MATCH' ? 14 : 24;
    summary =
      senderStatus === 'OFFICIAL_DLT_MATCH'
        ? `GENUINE BANK-SERVER OTP FORMAT — Matches ${claimedEntity?.name || 'registered bank'}'s official TRAI DLT header and passes all ${passCount} security checks (no unofficial links, no credential requests, no threats). Use this OTP only if you personally initiated the request.`
        : `LIKELY OFFICIAL BANK OTP FORMAT — Passes all message-content forensic checks (clean OTP structure, no links, no share/callback requests). Confirm the SMS sender header in your phone's Messages app is an official 6-letter bank DLT code (never a 10-digit mobile number).`;
  } else {
    authenticityVerdict = 'SUSPICIOUS_VERIFY_SENDER';
    forensicRiskFloor = 38;
    summary =
      'UNVERIFIED / NEEDS CAUTION — Some expected official bank OTP signals (such as a verified DLT sender header or transaction details) are missing. Verify the sender header on your phone and never share any OTP.';
  }

  return {
    report: {
      is_otp_or_bank_message: true,
      authenticity_verdict: authenticityVerdict,
      claimed_bank: claimedEntity?.name ?? null,
      sender_id_checked: senderId,
      sender_header_status: senderStatus,
      official_bank_domains: claimedEntity?.officialDomains ?? [],
      official_dlt_headers: claimedEntity?.dltHeaders ?? [],
      embedded_links_found: embeddedLinks,
      callback_numbers_found: callbackNumbers,
      detail_checks: checks,
      summary,
      verification_boundary_note: verificationBoundaryNote,
    },
    forensicRiskFloor,
    forensicRiskCap,
    extraFlags,
  };
}
