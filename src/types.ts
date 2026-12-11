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
