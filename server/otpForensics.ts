import type { OtpForensicCheck, OtpForensicReport } from './types.ts';

interface OfficialBankEntity {
  name: string;
  aliases: RegExp;
  officialDomains: string[];
  officialSenderCodes: string[]; // TRAI DLT 6-char entity codes (without 2-char operator prefix / suffix)
  officialHelpline: string;
}

export const OFFICIAL_BANK_REGISTRY: OfficialBankEntity[] = [
  {
    name: 'State Bank of India (SBI)',
    aliases: /\b(sbi|state\s+bank\s+of\s+india|yono\s*sbi|onlinesbi)\b|ఎస్బీఐ|స్టేట్\s*బ్యాంక్/i,
    officialDomains: ['onlinesbi.sbi', 'sbi.co.in', 'bank.sbi', 'sbicard.com'],
    officialSenderCodes: ['SBIINB', 'SBIPSG', 'CBSSBI', 'SBICRD', 'SBIYNO', 'SBIUPI', 'ATMSBI'],
    officialHelpline: '1800-1234 / 1800-2100',
  },
  {
    name: 'HDFC Bank',
    aliases: /\b(hdfc|hdfc\s+bank|payzapp)\b|హెచ్‌డీఎఫ్‌సీ/i,
    officialDomains: ['hdfcbank.com', 'netbanking.hdfcbank.com'],
    officialSenderCodes: ['HDFCBK', 'HDFCCC', 'HDFCIB', 'HDFC'],
    officialHelpline: '1800-1600 / 1800-2600',
  },
  {
    name: 'ICICI Bank',
    aliases: /\b(icici|icici\s+bank|imobile)\b|ఐసీఐసీఐ/i,
    officialDomains: ['icicibank.com'],
    officialSenderCodes: ['ICICIB', 'ICICIC', 'ICICIP'],
    officialHelpline: '1800-1080',
  },
  {
    name: 'Axis Bank',
    aliases: /\b(axis\s+bank|axisbank)\b|యాక్సిస్\s*బ్యాంక్/i,
    officialDomains: ['axisbank.com'],
    officialSenderCodes: ['AXISBK', 'AXISCC', 'AXISIN'],
    officialHelpline: '1860-419-5555',
  },
  {
    name: 'Kotak Mahindra Bank',
    aliases: /\b(kotak|kotak\s+bank|kotak\s+mahindra|811)\b/i,
    officialDomains: ['kotak.com'],
    officialSenderCodes: ['KOTAKB', 'KOTAKC', 'KOTAKM'],
    officialHelpline: '1860-266-2666',
  },
  {
    name: 'Punjab National Bank (PNB)',
    aliases: /\b(pnb|punjab\s+national\s+bank)\b/i,
    officialDomains: ['pnbindia.in', 'netpnb.com'],
    officialSenderCodes: ['PNBSMS', 'PNBBNK', 'PNBCRD'],
    officialHelpline: '1800-1800 / 1800-2021',
  },
  {
    name: 'Bank of Baroda (BoB)',
    aliases: /\b(bank\s+of\s+baroda|bob\s+world)\b/i,
    officialDomains: ['bankofbaroda.in'],
    officialSenderCodes: ['BOBTXN', 'BOBSMS', 'BOBCRD'],
    officialHelpline: '1800-5700',
  },
  {
    name: 'Canara Bank',
    aliases: /\b(canara\s+bank|canara)\b/i,
    officialDomains: ['canarabank.com'],
    officialSenderCodes: ['CANBNK', 'CANARA'],
    officialHelpline: '1800-1030',
  },
  {
    name: 'Union Bank of India',
    aliases: /\b(union\s+bank)\b/i,
    officialDomains: ['unionbankofindia.co.in'],
    officialSenderCodes: ['UBOIIN', 'UNIONB', 'UBININ'],
    officialHelpline: '1800-2222-44',
  },
  {
    name: 'Indian Bank',
    aliases: /\b(indian\s+bank)\b/i,
    officialDomains: ['indianbank.in'],
    officialSenderCodes: ['INDBNK', 'INDIAN'],
    officialHelpline: '1800-425-00000',
  },
  {
    name: 'Bank of India (BOI)',
    aliases: /\b(bank\s+of\s+india|boi\s+star)\b/i,
    officialDomains: ['bankofindia.co.in'],
    officialSenderCodes: ['BOIIND', 'BOISMS'],
    officialHelpline: '1800-103-1906',
  },
  {
    name: 'Paytm / Paytm Payments',
    aliases: /\b(paytm)\b/i,
    officialDomains: ['paytm.com'],
    officialSenderCodes: ['PAYTMB', 'iPAYTM', 'PYTM'],
    officialHelpline: '0120-4456-456',
  },
  {
    name: 'PhonePe',
    aliases: /\b(phonepe|phone\s*pe)\b/i,
    officialDomains: ['phonepe.com'],
    officialSenderCodes: ['PHONPE', 'PHNEPE'],
    officialHelpline: 'In-app PhonePe Help',
  },
  {
    name: 'Google Pay (GPay)',
    aliases: /\b(google\s*pay|gpay)\b/i,
    officialDomains: ['pay.google.com'],
    officialSenderCodes: ['GOOGLE', 'GOOGLP'],
    officialHelpline: '1800-419-0157',
  },
  {
    name: 'UIDAI / Aadhaar',
    aliases: /\b(uidai|aadhaar|aadhar)\b|ఆధార్/i,
    officialDomains: ['uidai.gov.in', 'myaadhaar.uidai.gov.in'],
    officialSenderCodes: ['UIDAI', 'AADHAR', 'UIDAIC'],
    officialHelpline: '1947',
  },
  {
    name: 'Income Tax India',
    aliases: /\b(income\s+tax|e-filing|itd\s+refund|pan\s+card)\b/i,
    officialDomains: ['incometax.gov.in'],
    officialSenderCodes: ['ITDEFL', 'INCOMT', 'CPCBNG'],
    officialHelpline: '1800-103-0025',
  },
  {
    name: 'Reserve Bank of India (RBI)',
    aliases: /\b(rbi|reserve\s+bank\s+of\s+india)\b|ఆర్బీఐ/i,
    officialDomains: ['rbi.org.in'],
    officialSenderCodes: ['RBISAY', 'RBIIND'],
    officialHelpline: '14440',
  },
];

const OTP_TRIGGER_RE =
  /\b(otp|one[\s-]?time\s+(?:password|passcode|pin|code)|verification\s+code|security\s+code|login\s+code|auth(?:entication)?\s+code|cvv|mpin|upi\s+pin|kyc|netbanking|debit\s+card|credit\s+card|a\/c|acct|account\s+xx\d+|txn|transaction)\b|ఓటీపీ|ఓటిపి|పిన్\s*నంబర్|కేవైసీ/i;

const NUMERIC_OTP_CODE_RE = /\b\d{4,8}\b/;
const MASKED_ACCOUNT_RE = /\b(?:a\/c|acct|account|card|ending(?:\s+with|\s+in)?|xx+|\*+)\s*(?:no\.?\s*)?(?:xx+|x{2,}|\*{2,}|#)?\d{3,4}\b/i;
const TXN_AMOUNT_RE = /\b(?:rs\.?|inr|₹|\$|usd)\s*[\d,]+(?:\.\d{1,2})?\b/i;
const DO_NOT_SHARE_RE = /\b(do\s+not\s+share|never\s+share|don'?t\s+share|confidential|not\s+to\s+be\s+shared|valid\s+for\s+\d+\s*(?:min|minute|sec))/i;
const REQUESTING_OTP_RE = /\b(share\s+(?:your\s+|this\s+|the\s+)?otp|send\s+(?:me\s+|your\s+)?otp|enter\s+(?:your\s+)?otp|provide\s+(?:your\s+)?(?:bank\s+)?otp|tell\s+(?:us\s+|me\s+)?(?:the\s+)?otp|reply\s+with\s+otp|submit\s+otp|verify\s+otp\s+at|click.*otp)\b|ఓటీపీ.*(?:ఇవ్వండి|చెప్పండి|షేర్|అప్‌డేట్|నమోదు)/i;
const RECEIVE_MONEY_OTP_RE = /\b(receive|claim|credit|refund|prize|cashback|won)\b.{0,70}\b(otp|pin|upi\s*pin)\b|\b(otp|pin|upi\s*pin)\b.{0,70}\b(receive|claim|credit|refund|prize|cashback|release\s+your\s+prize)\b/i;
const URGENCY_THREAT_RE = /\b(blocked|suspended|frozen|deactivated|closed|kyc\s+(?:expired|pending|suspended)|within\s+\d+\s*(?:min|hour|hr)|immediately|final\s+warning|legal\s+action)\b|అత్యవసరం|బ్లాక్|తక్షణమే|వెంటనే/i;
const URL_IN_MSG_RE = /\bhttps?:\/\/[^\s<>"{}|\\^`[\]]+|\b(?:bit\.ly|tinyurl\.com|t\.co|rb\.gy|is\.gd|cutt\.ly|shorturl\.at)\/[^\s]+/gi;
const CALLBACK_PHONE_RE = /(?:\+91[\s-]?)?[6-9]\d{9}\b/g;

// Indian TRAI DLT alphanumeric header format: e.g. JD-SBIINB-S, AX-HDFCBK-T, VM-ICICIB, BZ-PAYTMB-G
const TRAI_DLT_HEADER_RE = /^([A-Z]{2})[- ]?([A-Z0-9]{4,8})(?:-([STPG]))?$/i;
const PERSONAL_PHONE_SENDER_RE = /^(?:\+?\d{1,3}[\s-]?)?\d{10,13}$/;

export function findOfficialBankEntity(text: string, senderId?: string): OfficialBankEntity | null {
  const combined = `${senderId || ''} ${text}`;
  for (const entity of OFFICIAL_BANK_REGISTRY) {
    if (entity.aliases.test(combined)) {
      return entity;
    }
  }
  if (senderId) {
    const cleanSender = senderId.trim().toUpperCase();
    const dltMatch = cleanSender.match(TRAI_DLT_HEADER_RE);
    const code = dltMatch ? dltMatch[2].toUpperCase() : cleanSender.replace(/[^A-Z0-9]/g, '');
    for (const entity of OFFICIAL_BANK_REGISTRY) {
      if (entity.officialSenderCodes.some((c) => code === c || code.includes(c))) {
        return entity;
      }
    }
  }
  return null;
}

export function analyzeOtpForensics(
  messageText: string,
  rawSenderId?: string
): OtpForensicReport {
  const text = messageText.trim();
  const senderId = rawSenderId?.trim() || null;
  const isOtpRelated = OTP_TRIGGER_RE.test(text) || Boolean(senderId);

  if (!isOtpRelated) {
    return {
      is_otp_related: false,
      authenticity_verdict: 'SUSPICIOUS_UNVERIFIED',
      detected_entity: null,
      official_domains: [],
      official_sender_ids: [],
      sender_id_provided: null,
      sender_id_status: 'NOT_PROVIDED',
      forensic_risk_delta: 0,
      checks: [],
      verification_boundary_note: '',
    };
  }

  const entity = findOfficialBankEntity(text, senderId ?? undefined);
  const checks: OtpForensicCheck[] = [];
  let failCount = 0;
  let warnCount = 0;
  let passCount = 0;
  let forensicRiskDelta = 0;

  // 1. Sender ID / TRAI DLT Header Inspection
  let senderStatus: OtpForensicReport['sender_id_status'] = 'NOT_PROVIDED';
  if (!senderId) {
    senderStatus = 'NOT_PROVIDED';
    warnCount++;
    checks.push({
      label: 'SMS Sender Header (DLT / Bank Gateway)',
      status: 'warn',
      detail:
        'No Sender ID provided. Check the sender name at the top of your SMS: genuine Indian bank OTPs arrive from 6-letter alphanumeric headers (e.g. JD-SBIINB-S, AX-HDFCBK-S), never from a 10-digit mobile number or WhatsApp.',
    });
  } else {
    const cleanSender = senderId.replace(/\s+/g, '');
    if (PERSONAL_PHONE_SENDER_RE.test(cleanSender)) {
      senderStatus = 'PERSONAL_NUMBER_FAKE';
      failCount += 2;
      forensicRiskDelta += 45;
      checks.push({
        label: 'SMS Sender Header (DLT / Bank Gateway)',
        status: 'fail',
        detail: `Sender "${senderId}" is a regular phone number, NOT an official bank SMS server. Banks NEVER send genuine OTPs or KYC alerts from personal 10-digit mobile numbers.`,
      });
    } else if (/whatsapp|telegram|gmail|yahoo|unknown/i.test(cleanSender)) {
      senderStatus = 'MISMATCH_OR_PROMO';
      failCount += 2;
      forensicRiskDelta += 40;
      checks.push({
        label: 'SMS Sender Header (DLT / Bank Gateway)',
        status: 'fail',
        detail: `Sender "${senderId}" is not an official DLT bank SMS gateway. Official transactional OTPs are not sent via personal chat accounts or free webmail.`,
      });
    } else {
      const match = cleanSender.match(TRAI_DLT_HEADER_RE);
      if (match) {
        const entityCode = match[2].toUpperCase();
        const suffix = match[3]?.toUpperCase();
        const matchesKnownEntity = entity
          ? entity.officialSenderCodes.some((c) => entityCode === c)
          : OFFICIAL_BANK_REGISTRY.some((e) => e.officialSenderCodes.includes(entityCode));

        if (suffix === 'P') {
          senderStatus = 'MISMATCH_OR_PROMO';
          failCount++;
          forensicRiskDelta += 25;
          checks.push({
            label: 'SMS Sender Header (DLT / Bank Gateway)',
            status: 'fail',
            detail: `Sender "${senderId}" ends with "-P" (Promotional). Genuine bank OTPs use "-S" (Service) or "-T" (Transactional), never Promotional headers.`,
          });
        } else if (matchesKnownEntity) {
          senderStatus = 'OFFICIAL_MATCH';
          passCount += 2;
          forensicRiskDelta -= 20;
          checks.push({
            label: 'SMS Sender Header (DLT / Bank Gateway)',
            status: 'pass',
            detail: `Sender "${senderId}" matches the official TRAI DLT alphanumeric header format (${entityCode}${suffix ? `-${suffix}` : ''}) registered for ${entity?.name || 'this institution'}.`,
          });
        } else if (entity) {
          senderStatus = 'MISMATCH_OR_PROMO';
          failCount++;
          forensicRiskDelta += 32;
          checks.push({
            label: 'SMS Sender Header (DLT / Bank Gateway)',
            status: 'fail',
            detail: `Sender code "${entityCode}" does not match known official DLT headers for ${entity.name} (${entity.officialSenderCodes.slice(0, 4).join(', ')}).`,
          });
        } else {
          senderStatus = 'VALID_DLT_UNVERIFIED_ENTITY';
          warnCount++;
          checks.push({
            label: 'SMS Sender Header (DLT / Bank Gateway)',
            status: 'warn',
            detail: `Sender "${senderId}" follows standard alphanumeric DLT format, but "${entityCode}" is not in our verified bank header directory—confirm it matches previous genuine SMS from your bank.`,
          });
        }
      } else {
        senderStatus = 'MISMATCH_OR_PROMO';
        failCount++;
        forensicRiskDelta += 28;
        checks.push({
          label: 'SMS Sender Header (DLT / Bank Gateway)',
          status: 'fail',
          detail: `Sender "${senderId}" does not match standard bank alphanumeric DLT header format (e.g. XX-BANKID-S).`,
        });
      }
    }
  }

  // 2. Embedded Links & Official Domain Audit
  const urls = Array.from(new Set(text.match(URL_IN_MSG_RE) ?? []));
  if (urls.length === 0) {
    passCount++;
    checks.push({
      label: 'Embedded Links & Domain Audit',
      status: 'pass',
      detail: 'No clickable web links inside the message (standard for genuine bank-generated OTP SMS).',
    });
  } else {
    let allOfficial = true;
    const badHosts: string[] = [];
    for (const rawUrl of urls) {
      try {
        const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
        const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
        const matchesOfficial = entity
          ? entity.officialDomains.some((d) => host === d || host.endsWith(`.${d}`))
          : OFFICIAL_BANK_REGISTRY.some((e) =>
              e.officialDomains.some((d) => host === d || host.endsWith(`.${d}`))
            );
        if (!matchesOfficial || parsed.protocol === 'http:') {
          allOfficial = false;
          badHosts.push(host);
        }
      } catch {
        allOfficial = false;
        badHosts.push(rawUrl);
      }
    }

    if (!allOfficial) {
      failCount += 2;
      forensicRiskDelta += 38;
      checks.push({
        label: 'Embedded Links & Domain Audit',
        status: 'fail',
        detail: `Contains unofficial or unencrypted link(s): ${badHosts.join(', ')}. ${
          entity
            ? `${entity.name}'s official website is ${entity.officialDomains.join(' / ')}.`
            : 'Genuine bank OTP SMS messages never ask you to click unverified links.'
        }`,
      });
    } else {
      warnCount++;
      checks.push({
        label: 'Embedded Links & Domain Audit',
        status: 'warn',
        detail: `Contains a link pointing to ${entity?.officialDomains[0] || 'a known domain'}, though standard OTP SMS rarely requires clicking links.`,
      });
    }
  }

  // 3. OTP Action Direction (Issuing OTP vs Requesting/Stealing OTP)
  const asksToShareOtp = REQUESTING_OTP_RE.test(text) || RECEIVE_MONEY_OTP_RE.test(text);
  const hasDoNotShare = DO_NOT_SHARE_RE.test(text);
  const hasOtpDigits = NUMERIC_OTP_CODE_RE.test(text);

  if (asksToShareOtp) {
    failCount += 2;
    forensicRiskDelta += 42;
    checks.push({
      label: 'OTP Purpose & Direction Check',
      status: 'fail',
      detail:
        'Message asks you to share, reply with, or enter an OTP on a link (or claims an OTP is needed to receive money/prizes). Genuine bank servers NEVER ask you to share an OTP or enter one to receive funds.',
    });
  } else if (hasOtpDigits && hasDoNotShare) {
    passCount += 2;
    forensicRiskDelta -= 18;
    checks.push({
      label: 'OTP Purpose & Direction Check',
      status: 'pass',
      detail:
        'Follows genuine bank OTP structure: delivers a numeric one-time code along with a standard "do not share" security warning or expiry window.',
    });
  } else if (hasOtpDigits) {
    warnCount++;
    checks.push({
      label: 'OTP Purpose & Direction Check',
      status: 'warn',
      detail:
        'Contains a numeric code, but lacks standard anti-sharing warning text or validity duration. Only use this code if YOU just initiated the action.',
    });
  } else {
    warnCount++;
    checks.push({
      label: 'OTP Purpose & Direction Check',
      status: 'warn',
      detail:
        'Mentions OTP/banking credentials without delivering a standard one-time code — common in phishing lures.',
    });
  }

  // 4. Transaction / Account Context & Masked Details
  const hasMaskedAcct = MASKED_ACCOUNT_RE.test(text);
  const hasAmount = TXN_AMOUNT_RE.test(text);
  if (hasMaskedAcct || hasAmount) {
    passCount++;
    checks.push({
      label: 'Masked Account / Transaction Reference',
      status: 'pass',
      detail:
        'Includes masked account/card digits or specific transaction amount context consistent with direct bank-server alerts.',
    });
  } else {
    warnCount++;
    checks.push({
      label: 'Masked Account / Transaction Reference',
      status: 'warn',
      detail:
        'Does not reference your masked card/account last 4 digits (e.g. XX1234) or a specific transaction you initiated.',
    });
  }

  // 5. Threat / Urgency / Callback Phone Number Check
  const hasUrgencyThreat = URGENCY_THREAT_RE.test(text);
  const callbackNumbers = text.match(CALLBACK_PHONE_RE) ?? [];
  if (hasUrgencyThreat || callbackNumbers.length > 0) {
    failCount++;
    forensicRiskDelta += 26;
    checks.push({
      label: 'Social-Engineering & Callback Number Check',
      status: 'fail',
      detail: [
        hasUrgencyThreat
          ? 'Contains account-blocking threats or artificial countdown pressure (never present in genuine bank-generated OTPs).'
          : '',
        callbackNumbers.length > 0
          ? 'Includes a 10-digit mobile callback number instead of an official bank toll-free helpline.'
          : '',
      ]
        .filter(Boolean)
        .join(' '),
    });
  } else {
    passCount++;
    checks.push({
      label: 'Social-Engineering & Callback Number Check',
      status: 'pass',
      detail: 'No fear tactics, account-suspension threats, or personal mobile callback numbers found.',
    });
  }

  // Derive clear authenticity verdict
  let authenticity_verdict: OtpForensicReport['authenticity_verdict'];
  if (failCount >= 1) {
    authenticity_verdict = 'FAKE_OR_SPOOFED_OTP';
  } else if (
    passCount >= 4 &&
    (senderStatus === 'OFFICIAL_MATCH' || (senderStatus === 'NOT_PROVIDED' && hasOtpDigits && hasDoNotShare && urls.length === 0))
  ) {
    authenticity_verdict = 'LIKELY_OFFICIAL_BANK_FORMAT';
  } else {
    authenticity_verdict = 'SUSPICIOUS_UNVERIFIED';
  }

  return {
    is_otp_related: true,
    authenticity_verdict,
    detected_entity: entity?.name ?? null,
    official_domains: entity?.officialDomains ?? [],
    official_sender_ids: entity?.officialSenderCodes ?? [],
    sender_id_provided: senderId,
    sender_id_status: senderStatus,
    forensic_risk_delta: forensicRiskDelta,
    checks,
    verification_boundary_note:
      'Transparency note: No public web app can directly connect to a bank’s private SMS gateway. This authenticity report checks TRAI DLT alphanumeric sender headers, embedded domain authenticity against official bank sites, OTP structure, and social-engineering markers. Even if an OTP format looks genuine, NEVER share it with anyone or enter it for a transaction you did not personally start.',
  };
}
