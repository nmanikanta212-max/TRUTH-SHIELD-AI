import Database from 'better-sqlite3';
import path from 'path';
import type { DashboardStats, HistoryRecord, ScanResult, ScanType } from './types.ts';

const dbPath = path.resolve(process.cwd(), 'truth_shield.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS scans (
    id TEXT PRIMARY KEY,
    scan_type TEXT NOT NULL,
    masked_input TEXT NOT NULL,
    verdict TEXT NOT NULL,
    risk_score INTEGER NOT NULL,
    risk_level TEXT NOT NULL,
    status_color TEXT NOT NULL,
    category TEXT NOT NULL,
    summary TEXT NOT NULL,
    demo_mode INTEGER NOT NULL DEFAULT 0,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scan_telemetry (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scan_type TEXT NOT NULL,
    verdict TEXT NOT NULL,
    risk_level TEXT NOT NULL,
    status_color TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    content_type TEXT NOT NULL,
    masked_content TEXT NOT NULL,
    reason TEXT NOT NULL,
    source_channel TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS feedback (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email_masked TEXT NOT NULL,
    rating INTEGER NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_scans_created_at ON scans(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_scans_type_risk ON scans(scan_type, risk_level);
  CREATE INDEX IF NOT EXISTS idx_telemetry_created ON scan_telemetry(created_at DESC);
`);

/**
 * Masks PII (phone numbers, email addresses, Aadhaar/card/bank account numbers, UPI IDs)
 * prior to saving any user-submitted text when consent is enabled.
 */
export function maskPII(raw: string): string {
  let masked = raw;
  // Mask email addresses
  masked = masked.replace(
    /\b([A-Za-z0-9._%+-]{1,2})[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g,
    '$1***@$2'
  );
  // Mask Indian & international phone numbers (+91 / 10-digit mobile)
  masked = masked.replace(
    /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3}\)?[\s-]?)?\b\d{3}[\s-]?\d{3}[\s-]?\d{4}\b/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) return match;
      return `[PHONE:****${digits.slice(-2)}]`;
    }
  );
  // Mask 12-19 digit numbers (Aadhaar, bank accounts, payment cards)
  masked = masked.replace(/\b(?:\d[\s-]?){11,18}\d\b/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length < 11) return match;
    return `[ACCOUNT/ID:****${digits.slice(-4)}]`;
  });
  // Mask explicit OTP digits following OTP/PIN keyword
  masked = masked.replace(
    /\b(otp|pin|cvv|passcode)\s*[:#-]?\s*(\d{4,8})\b/gi,
    '$1: [REDACTED]'
  );
  return masked;
}

const insertTelemetryStmt = db.prepare(`
  INSERT INTO scan_telemetry (scan_type, verdict, risk_level, status_color, created_at)
  VALUES (?, ?, ?, ?, ?)
`);

const insertScanStmt = db.prepare(`
  INSERT INTO scans (
    id, scan_type, masked_input, verdict, risk_score, risk_level,
    status_color, category, summary, demo_mode, result_json, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

export function recordAnonymousMetric(result: ScanResult): void {
  insertTelemetryStmt.run(
    result.scan_type,
    result.verdict,
    result.risk_level,
    result.status_color,
    result.created_at
  );
}

export function saveScanToHistory(result: ScanResult): void {
  const maskedOriginal = maskPII(result.original_input);
  const maskedPreview = maskPII(result.input_preview);
  const sanitizedResult: ScanResult = {
    ...result,
    original_input: maskedOriginal,
    input_preview: maskedPreview,
    saved_to_history: true,
  };
  insertScanStmt.run(
    result.id,
    result.scan_type,
    maskedPreview,
    result.verdict,
    result.risk_score,
    result.risk_level,
    result.status_color,
    result.category,
    result.summary,
    result.demo_mode ? 1 : 0,
    JSON.stringify(sanitizedResult),
    result.created_at
  );
}

export function getHistory(filters: {
  category?: string;
  risk?: string;
  search?: string;
  limit?: number;
}): Array<Omit<HistoryRecord, 'result_json'> & { result: ScanResult }> {
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters.category && ['message', 'news', 'url'].includes(filters.category)) {
    clauses.push('scan_type = ?');
    params.push(filters.category);
  }
  if (filters.risk && ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(filters.risk)) {
    clauses.push('risk_level = ?');
    params.push(filters.risk);
  }
  if (filters.search && filters.search.trim().length > 0) {
    clauses.push('(masked_input LIKE ? OR category LIKE ? OR summary LIKE ?)');
    const q = `%${filters.search.trim().slice(0, 120)}%`;
    params.push(q, q, q);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const limit = Math.min(Math.max(filters.limit ?? 100, 1), 200);
  params.push(limit);

  const stmt = db.prepare(`
    SELECT id, scan_type, masked_input, verdict, risk_score, risk_level,
           status_color, category, summary, demo_mode, result_json, created_at
    FROM scans
    ${whereSql}
    ORDER BY created_at DESC
    LIMIT ?
  `);

  const rows = stmt.all(...params) as Array<Omit<HistoryRecord, 'demo_mode'> & { demo_mode: number }>;
  return rows.map((row) => ({
    id: row.id,
    scan_type: row.scan_type as ScanType,
    masked_input: row.masked_input,
    verdict: row.verdict,
    risk_score: row.risk_score,
    risk_level: row.risk_level,
    status_color: row.status_color,
    category: row.category,
    summary: row.summary,
    demo_mode: Boolean(row.demo_mode),
    created_at: row.created_at,
    result: JSON.parse(row.result_json) as ScanResult,
  }));
}

export function getScanById(id: string): ScanResult | null {
  const stmt = db.prepare('SELECT result_json FROM scans WHERE id = ?');
  const row = stmt.get(id) as { result_json: string } | undefined;
  if (!row) return null;
  return JSON.parse(row.result_json) as ScanResult;
}

export function deleteHistoryById(id: string): boolean {
  const stmt = db.prepare('DELETE FROM scans WHERE id = ?');
  const info = stmt.run(id);
  return info.changes > 0;
}

export function deleteAllHistory(): number {
  const stmt = db.prepare('DELETE FROM scans');
  const info = stmt.run();
  return info.changes;
}

export function getDashboardStats(isDemoMode: boolean): DashboardStats {
  const totals = db
    .prepare(`
      SELECT
        COUNT(*) AS total_scans,
        SUM(CASE WHEN verdict IN ('SCAM', 'SUSPICIOUS', 'FAKE_NEWS') OR risk_level IN ('MEDIUM', 'HIGH', 'CRITICAL') THEN 1 ELSE 0 END) AS suspicious_count,
        SUM(CASE WHEN scan_type = 'url' AND risk_level IN ('HIGH', 'CRITICAL') THEN 1 ELSE 0 END) AS malicious_urls,
        SUM(CASE WHEN (scan_type = 'news' AND risk_level IN ('MEDIUM', 'HIGH', 'CRITICAL')) OR verdict = 'FAKE_NEWS' THEN 1 ELSE 0 END) AS fake_news_claims,
        SUM(CASE WHEN status_color = 'GREEN' THEN 1 ELSE 0 END) AS safe_dist,
        SUM(CASE WHEN status_color = 'YELLOW' THEN 1 ELSE 0 END) AS review_dist,
        SUM(CASE WHEN status_color IN ('ORANGE', 'RED') THEN 1 ELSE 0 END) AS high_dist
      FROM scan_telemetry
    `)
    .get() as {
      total_scans: number;
      suspicious_count: number | null;
      malicious_urls: number | null;
      fake_news_claims: number | null;
      safe_dist: number | null;
      review_dist: number | null;
      high_dist: number | null;
    };

  // Build last 7 days activity series from real telemetry
  const dayRows = db
    .prepare(`
      SELECT
        substr(created_at, 1, 10) AS day,
        COUNT(*) AS total,
        SUM(CASE WHEN status_color IN ('ORANGE', 'RED') THEN 1 ELSE 0 END) AS high_risk,
        SUM(CASE WHEN status_color = 'GREEN' THEN 1 ELSE 0 END) AS safe
      FROM scan_telemetry
      WHERE created_at >= date('now', '-6 days')
      GROUP BY substr(created_at, 1, 10)
      ORDER BY day ASC
    `)
    .all() as Array<{ day: string; total: number; high_risk: number; safe: number }>;

  const dayMap = new Map(dayRows.map((r) => [r.day, r]));
  const activity_series: DashboardStats['activity_series'] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const entry = dayMap.get(iso);
    activity_series.push({
      date: label,
      total: entry?.total ?? 0,
      high_risk: entry?.high_risk ?? 0,
      safe: entry?.safe ?? 0,
    });
  }

  const recentRows = db
    .prepare(`
      SELECT id, scan_type, masked_input, verdict, risk_score, risk_level, status_color, category, created_at
      FROM scans
      ORDER BY created_at DESC
      LIMIT 8
    `)
    .all() as DashboardStats['recent_scans'];

  return {
    total_scans: totals.total_scans ?? 0,
    suspicious_count: totals.suspicious_count ?? 0,
    malicious_urls: totals.malicious_urls ?? 0,
    fake_news_claims: totals.fake_news_claims ?? 0,
    distribution: {
      no_significant_indicators: totals.safe_dist ?? 0,
      needs_review: totals.review_dist ?? 0,
      high_risk: totals.high_dist ?? 0,
    },
    activity_series,
    recent_scans: recentRows,
    demo_mode: isDemoMode,
  };
}

export function saveReport(data: {
  id: string;
  content_type: string;
  content: string;
  reason: string;
  source_channel?: string;
}): { id: string; created_at: string } {
  const created_at = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO reports (id, content_type, masked_content, reason, source_channel, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    data.id,
    data.content_type,
    maskPII(data.content),
    data.reason,
    data.source_channel ?? 'web',
    created_at
  );
  return { id: data.id, created_at };
}

export function saveFeedback(data: {
  id: string;
  name: string;
  email: string;
  rating: number;
  message: string;
}): { id: string; created_at: string } {
  const created_at = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO feedback (id, name, email_masked, rating, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(data.id, data.name, maskPII(data.email), data.rating, data.message, created_at);
  return { id: data.id, created_at };
}

export function getDbHealth(): { ok: boolean; savedScans: number; reportsCount: number; feedbackCount: number } {
  const scansCount = (db.prepare('SELECT COUNT(*) AS c FROM scans').get() as { c: number }).c;
  const reportsCount = (db.prepare('SELECT COUNT(*) AS c FROM reports').get() as { c: number }).c;
  const feedbackCount = (db.prepare('SELECT COUNT(*) AS c FROM feedback').get() as { c: number }).c;
  return { ok: true, savedScans: scansCount, reportsCount, feedbackCount };
}
