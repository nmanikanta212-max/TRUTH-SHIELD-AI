import Database from 'better-sqlite3';
import crypto from 'crypto';
import path from 'path';
import { promisify } from 'util';
import { maskPII } from './db.ts';
import type { ScanResult, ScanType } from './types.ts';

const scryptAsync = promisify(crypto.scrypt);

const dbPath = path.resolve(process.cwd(), 'truth_shield.db');
const authDb = new Database(dbPath);

authDb.pragma('journal_mode = WAL');
authDb.pragma('foreign_keys = ON');

authDb.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    preferred_language TEXT NOT NULL DEFAULT 'en',
    preferred_theme TEXT NOT NULL DEFAULT 'dark',
    auto_save_history INTEGER NOT NULL DEFAULT 0,
    alert_level TEXT NOT NULL DEFAULT 'ALL',
    emergency_contact_name TEXT NOT NULL DEFAULT '',
    emergency_contact_phone TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    user_agent TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_scans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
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
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS trusted_domains (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    domain TEXT NOT NULL,
    label TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_user_scans_user_created ON user_scans(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_trusted_domains_user ON trusted_domains(user_id);
`);

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  preferred_language: 'en' | 'te';
  preferred_theme: 'dark' | 'light';
  auto_save_history: boolean;
  alert_level: 'ALL' | 'HIGH_ONLY';
  emergency_contact_name: string;
  emergency_contact_phone: string;
  created_at: string;
  updated_at: string;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  preferred_language: string;
  preferred_theme: string;
  auto_save_history: number;
  alert_level: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  created_at: string;
  updated_at: string;
}

export interface TrustedDomainRecord {
  id: string;
  domain: string;
  label: string;
  created_at: string;
}

function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    preferred_language: row.preferred_language === 'te' ? 'te' : 'en',
    preferred_theme: row.preferred_theme === 'light' ? 'light' : 'dark',
    auto_save_history: Boolean(row.auto_save_history),
    alert_level: row.alert_level === 'HIGH_ONLY' ? 'HIGH_ONLY' : 'ALL',
    emergency_contact_name: row.emergency_contact_name || '',
    emergency_contact_phone: row.emergency_contact_phone || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export async function registerUser(params: {
  name: string;
  email: string;
  password: string;
  userAgent?: string;
}): Promise<{ user: PublicUser; token: string }> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = authDb
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(normalizedEmail) as { id: string } | undefined;

  if (existing) {
    throw new Error('An account with this email already exists.');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(params.password);

  authDb
    .prepare(
      `INSERT INTO users (
        id, name, email, password_hash, preferred_language, preferred_theme,
        auto_save_history, alert_level, emergency_contact_name, emergency_contact_phone,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'en', 'dark', 0, 'ALL', '', '', ?, ?)`
    )
    .run(id, params.name.trim(), normalizedEmail, passwordHash, now, now);

  const token = createSession(id, params.userAgent || '');
  const row = authDb.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;
  return { user: toPublicUser(row), token };
}

export async function loginUser(params: {
  email: string;
  password: string;
  userAgent?: string;
}): Promise<{ user: PublicUser; token: string } | null> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const row = authDb
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(normalizedEmail) as UserRow | undefined;

  if (!row) return null;
  const valid = await verifyPassword(params.password, row.password_hash);
  if (!valid) return null;

  const token = createSession(row.id, params.userAgent || '');
  return { user: toPublicUser(row), token };
}

export function createSession(userId: string, userAgent: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

  authDb
    .prepare(
      'INSERT INTO sessions (token_hash, user_id, user_agent, created_at, expires_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(tokenHash, userId, userAgent.slice(0, 200), now.toISOString(), expires.toISOString());

  return rawToken;
}

export function authenticateBearer(authHeader?: string): { user: PublicUser; tokenHash: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  if (rawToken.length < 32) return null;

  const tokenHash = hashToken(rawToken);
  const session = authDb
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    authDb.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  const userRow = authDb
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(session.user_id) as UserRow | undefined;

  if (!userRow) return null;
  return { user: toPublicUser(userRow), tokenHash };
}

export function revokeSession(tokenHash: string): void {
  authDb.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function revokeAllUserSessions(userId: string, keepTokenHash?: string): number {
  if (keepTokenHash) {
    const info = authDb
      .prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?')
      .run(userId, keepTokenHash);
    return info.changes;
  }
  const info = authDb.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  return info.changes;
}

export function getAccountSummary(userId: string): {
  active_sessions: number;
  personal_scans_count: number;
  high_risk_caught: number;
  trusted_domains_count: number;
} {
  const nowIso = new Date().toISOString();
  authDb.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowIso);

  const activeSessions = (
    authDb.prepare('SELECT COUNT(*) AS c FROM sessions WHERE user_id = ?').get(userId) as { c: number }
  ).c;

  const scanAgg = authDb
    .prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN risk_level IN ('HIGH', 'CRITICAL') THEN 1 ELSE 0 END) AS high_risk
       FROM user_scans WHERE user_id = ?`
    )
    .get(userId) as { total: number; high_risk: number | null };

  const trustedCount = (
    authDb.prepare('SELECT COUNT(*) AS c FROM trusted_domains WHERE user_id = ?').get(userId) as {
      c: number;
    }
  ).c;

  return {
    active_sessions: activeSessions,
    personal_scans_count: scanAgg.total ?? 0,
    high_risk_caught: scanAgg.high_risk ?? 0,
    trusted_domains_count: trustedCount,
  };
}

export function updateUserProfile(
  userId: string,
  updates: {
    name?: string;
    preferred_language?: 'en' | 'te';
    preferred_theme?: 'dark' | 'light';
    auto_save_history?: boolean;
    alert_level?: 'ALL' | 'HIGH_ONLY';
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
  }
): PublicUser {
  const current = authDb.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow;
  const now = new Date().toISOString();

  const nextName = updates.name !== undefined ? updates.name.trim() : current.name;
  const nextLang = updates.preferred_language ?? (current.preferred_language === 'te' ? 'te' : 'en');
  const nextTheme = updates.preferred_theme ?? (current.preferred_theme === 'light' ? 'light' : 'dark');
  const nextSave =
    updates.auto_save_history !== undefined
      ? updates.auto_save_history
        ? 1
        : 0
      : current.auto_save_history;
  const nextAlert = updates.alert_level ?? (current.alert_level === 'HIGH_ONLY' ? 'HIGH_ONLY' : 'ALL');
  const nextEcName =
    updates.emergency_contact_name !== undefined
      ? updates.emergency_contact_name.trim()
      : current.emergency_contact_name;
  const nextEcPhone =
    updates.emergency_contact_phone !== undefined
      ? updates.emergency_contact_phone.trim()
      : current.emergency_contact_phone;

  authDb
    .prepare(
      `UPDATE users
       SET name = ?, preferred_language = ?, preferred_theme = ?,
           auto_save_history = ?, alert_level = ?,
           emergency_contact_name = ?, emergency_contact_phone = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(nextName, nextLang, nextTheme, nextSave, nextAlert, nextEcName, nextEcPhone, now, userId);

  const updated = authDb.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow;
  return toPublicUser(updated);
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  keepTokenHash: string
): Promise<boolean> {
  const row = authDb.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as
    | { password_hash: string }
    | undefined;
  if (!row) return false;
  const ok = await verifyPassword(currentPassword, row.password_hash);
  if (!ok) return false;

  const newHash = await hashPassword(newPassword);
  authDb
    .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(newHash, new Date().toISOString(), userId);

  revokeAllUserSessions(userId, keepTokenHash);
  return true;
}

export async function deleteUserAccount(userId: string, password: string): Promise<boolean> {
  const row = authDb.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as
    | { password_hash: string }
    | undefined;
  if (!row) return false;
  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) return false;

  const info = authDb.prepare('DELETE FROM users WHERE id = ?').run(userId);
  return info.changes > 0;
}

export function saveUserScan(userId: string, result: ScanResult): void {
  const maskedOriginal = maskPII(result.original_input);
  const maskedPreview = maskPII(result.input_preview);
  const sanitized: ScanResult = {
    ...result,
    original_input: maskedOriginal,
    input_preview: maskedPreview,
    saved_to_history: true,
  };
  authDb
    .prepare(
      `INSERT OR REPLACE INTO user_scans (
        id, user_id, scan_type, masked_input, verdict, risk_score, risk_level,
        status_color, category, summary, demo_mode, result_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      result.id,
      userId,
      result.scan_type,
      maskedPreview,
      result.verdict,
      result.risk_score,
      result.risk_level,
      result.status_color,
      result.category,
      result.summary,
      result.demo_mode ? 1 : 0,
      JSON.stringify(sanitized),
      result.created_at
    );
}

export function getUserScans(
  userId: string,
  search?: string
): Array<{
  id: string;
  scan_type: ScanType;
  masked_input: string;
  verdict: string;
  risk_score: number;
  risk_level: string;
  status_color: string;
  category: string;
  summary: string;
  demo_mode: boolean;
  created_at: string;
  result: ScanResult;
}> {
  const rows =
    search && search.trim()
      ? (authDb
          .prepare(
            `SELECT * FROM user_scans
             WHERE user_id = ? AND (masked_input LIKE ? OR category LIKE ? OR summary LIKE ?)
             ORDER BY created_at DESC LIMIT 100`
          )
          .all(userId, `%${search.trim().slice(0, 120)}%`, `%${search.trim().slice(0, 120)}%`, `%${search.trim().slice(0, 120)}%`) as Array<{
            id: string;
            scan_type: ScanType;
            masked_input: string;
            verdict: string;
            risk_score: number;
            risk_level: string;
            status_color: string;
            category: string;
            summary: string;
            demo_mode: number;
            result_json: string;
            created_at: string;
          }>)
      : (authDb
          .prepare('SELECT * FROM user_scans WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
          .all(userId) as Array<{
            id: string;
            scan_type: ScanType;
            masked_input: string;
            verdict: string;
            risk_score: number;
            risk_level: string;
            status_color: string;
            category: string;
            summary: string;
            demo_mode: number;
            result_json: string;
            created_at: string;
          }>);

  return rows.map((r) => ({
    id: r.id,
    scan_type: r.scan_type,
    masked_input: r.masked_input,
    verdict: r.verdict,
    risk_score: r.risk_score,
    risk_level: r.risk_level,
    status_color: r.status_color,
    category: r.category,
    summary: r.summary,
    demo_mode: Boolean(r.demo_mode),
    created_at: r.created_at,
    result: JSON.parse(r.result_json) as ScanResult,
  }));
}

export function deleteUserScan(userId: string, scanId: string): boolean {
  const info = authDb
    .prepare('DELETE FROM user_scans WHERE id = ? AND user_id = ?')
    .run(scanId, userId);
  return info.changes > 0;
}

export function clearUserScans(userId: string): number {
  const info = authDb.prepare('DELETE FROM user_scans WHERE user_id = ?').run(userId);
  return info.changes;
}

export function listTrustedDomains(userId: string): TrustedDomainRecord[] {
  return authDb
    .prepare('SELECT id, domain, label, created_at FROM trusted_domains WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as TrustedDomainRecord[];
}

export function addTrustedDomain(userId: string, domain: string, label: string): TrustedDomainRecord {
  const cleanDomain = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0];

  const existing = authDb
    .prepare('SELECT id FROM trusted_domains WHERE user_id = ? AND domain = ?')
    .get(userId, cleanDomain) as { id: string } | undefined;

  if (existing) {
    throw new Error('This domain is already in your trusted list.');
  }

  const count = (
    authDb.prepare('SELECT COUNT(*) AS c FROM trusted_domains WHERE user_id = ?').get(userId) as {
      c: number;
    }
  ).c;
  if (count >= 50) {
    throw new Error('Maximum of 50 trusted domains allowed per account.');
  }

  const record: TrustedDomainRecord = {
    id: crypto.randomUUID(),
    domain: cleanDomain,
    label: label.trim(),
    created_at: new Date().toISOString(),
  };

  authDb
    .prepare('INSERT INTO trusted_domains (id, user_id, domain, label, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(record.id, userId, record.domain, record.label, record.created_at);

  return record;
}

export function deleteTrustedDomain(userId: string, domainId: string): boolean {
  const info = authDb
    .prepare('DELETE FROM trusted_domains WHERE id = ? AND user_id = ?')
    .run(domainId, userId);
  return info.changes > 0;
}
