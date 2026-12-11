export type ScanType = 'message' | 'news' | 'url';
export type Verdict = 'SCAM' | 'FAKE_NEWS' | 'SUSPICIOUS' | 'LIKELY_SAFE';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type StatusColor = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
export type EvidenceTier =
  | 'CONFIRMED_MALICIOUS'
  | 'SUSPICIOUS_INDICATORS'
  | 'UNVERIFIED_CLAIM'
  | 'NO_SIGNIFICANT_INDICATORS';

export interface EvidenceLink {
  title: string;
  source: string;
  url: string;
  rating?: string;
}

export interface WebVerificationSource {
  title: string;
  url: string;
  publisher?: string;
  published_at?: string;
  is_fact_check?: boolean;
  is_trusted_outlet?: boolean;
}

export interface WebVerificationReport {
  link_authenticity:
    | 'OFFICIAL_VERIFIED'
    | 'FAKE_OR_SPOOFED'
    | 'SUSPICIOUS_UNVERIFIED'
    | 'NOT_APPLICABLE';
  news_verification_verdict?:
    | 'CORROBORATED_BY_NEWS'
    | 'DEBUNKED_OR_DISPUTED'
    | 'UNVERIFIED_NOT_IN_NEWS'
    | 'NOT_APPLICABLE';
  claimed_entity: string | null;
  official_domain: string | null;
  submitted_domain: string | null;
  domain_matches_official: boolean | null;
  search_query?: string | null;
  google_search_url?: string | null;
  google_news_url?: string | null;
  google_news_hits?: number;
  fact_check_hits?: number;
  trusted_outlet_hits?: number;
  live_search_engine?: string;
  summary: string;
  sources: WebVerificationSource[];
  grounded_via_live_search: boolean;
}

export interface OtpForensicCheck {
  label: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  detail: string;
}

export interface OtpForensicReport {
  is_otp_or_bank_message: boolean;
  authenticity_verdict:
    | 'LIKELY_OFFICIAL_BANK_OTP'
    | 'FAKE_SPAM_NOT_OFFICIAL_BANK'
    | 'SUSPICIOUS_VERIFY_SENDER'
    | 'NOT_BANK_OTP';
  claimed_bank: string | null;
  sender_id_checked: string | null;
  sender_header_status:
    | 'OFFICIAL_DLT_MATCH'
    | 'VALID_DLT_FORMAT_UNCONFIRMED'
    | 'PERSONAL_MOBILE_FAKE'
    | 'UNOFFICIAL_OR_SUSPICIOUS'
    | 'NOT_PROVIDED';
  official_bank_domains: string[];
  official_dlt_headers: string[];
  embedded_links_found: Array<{
    url: string;
    hostname: string;
    is_official_bank_domain: boolean;
  }>;
  callback_numbers_found: string[];
  detail_checks: OtpForensicCheck[];
  summary: string;
  verification_boundary_note: string;
}

export interface UrlTechnicalReport {
  normalized_url: string;
  scheme: string;
  hostname: string;
  uses_https: boolean;
  is_ip_host: boolean;
  is_shortener: boolean;
  subdomain_count: number;
  tld: string;
  suspicious_tld: boolean;
  lookalike_brand: string | null;
  dns_resolved?: boolean;
  tls_valid?: boolean | null;
  tls_issuer?: string | null;
  tls_subject?: string | null;
  official_domain_match?: {
    entity: string;
    official_domains: string[];
    is_official: boolean;
  } | null;
  redirect_chain: Array<{ url: string; status: number }>;
  redirect_blocked_reason: string | null;
  reputation_checks: Array<{
    provider: string;
    status: 'flagged' | 'clean' | 'unavailable';
    detail: string;
  }>;
}

export interface ScanResult {
  id: string;
  scan_type: ScanType;
  input_preview: string;
  original_input: string;
  verdict: Verdict;
  risk_score: number;
  risk_level: RiskLevel;
  status_color: StatusColor;
  status_description: string;
  evidence_tier: EvidenceTier;
  category: string;
  confidence: number;
  summary: string;
  red_flags: string[];
  explanation: string;
  recommended_action: string;
  highlighted_terms: string[];
  evidence_links: EvidenceLink[];
  url_report?: UrlTechnicalReport;
  web_verification?: WebVerificationReport;
  otp_forensics?: OtpForensicReport;
  rule_score: number;
  ai_score: number | null;
  demo_mode: boolean;
  demo_reason?: string;
  is_illustrative?: boolean;
  saved_to_history: boolean;
  disclaimer: string;
  created_at: string;
}

export interface HistoryItem {
  id: string;
  scan_type: ScanType;
  masked_input: string;
  verdict: Verdict;
  risk_score: number;
  risk_level: RiskLevel;
  status_color: StatusColor;
  category: string;
  summary: string;
  demo_mode: boolean;
  created_at: string;
  result: ScanResult;
}

export interface DashboardStats {
  total_scans: number;
  suspicious_count: number;
  malicious_urls: number;
  fake_news_claims: number;
  distribution: {
    no_significant_indicators: number;
    needs_review: number;
    high_risk: number;
  };
  activity_series: Array<{
    date: string;
    total: number;
    high_risk: number;
    safe: number;
  }>;
  recent_scans: Array<{
    id: string;
    scan_type: ScanType;
    masked_input: string;
    verdict: Verdict;
    risk_score: number;
    risk_level: RiskLevel;
    status_color: StatusColor;
    category: string;
    created_at: string;
  }>;
  demo_mode: boolean;
}

export interface HealthResponse {
  status: string;
  service: string;
  mode: 'LIVE_AI' | 'DEMO_MODE';
  demo_mode: boolean;
  gemini_model: string;
  integrations: {
    gemini: boolean;
    fact_check_api: boolean;
    safe_browsing_api: boolean;
    virustotal_api: boolean;
  };
  database: {
    ok: boolean;
    savedScans: number;
    reportsCount: number;
    feedbackCount: number;
  };
  timestamp: string;
}

export interface ThreatIntelResponse {
  live_intel_enabled: boolean;
  is_demo_data: boolean;
  items: Array<{
    id: string;
    title: string;
    category: string;
    severity: RiskLevel;
    region: string;
    summary: string;
    updated_at: string;
    source: string;
    is_demo_data: boolean;
  }>;
}
