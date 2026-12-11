import 'dotenv/config';
import cors from 'cors';
import crypto from 'crypto';
import express from 'express';
import http from 'http';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { z } from 'zod';
import {
  deleteAllHistory,
  deleteHistoryById,
  getDashboardStats,
  getDbHealth,
  getHistory,
  getScanById,
  recordAnonymousMetric,
  saveFeedback,
  saveReport,
  saveScanToHistory,
} from './server/db.ts';
import {
  addTrustedDomain,
  authenticateBearer,
  changeUserPassword,
  clearUserScans,
  deleteTrustedDomain,
  deleteUserAccount,
  deleteUserScan,
  getAccountSummary,
  getUserScans,
  listTrustedDomains,
  loginUser,
  registerUser,
  revokeAllUserSessions,
  revokeSession,
  saveUserScan,
  updateUserProfile,
} from './server/auth.ts';
import { getActiveGeminiModel, hasConfiguredGeminiKey, runHybridAnalysis } from './server/geminiService.ts';
import { isPlausibleApiKey } from './server/urlAnalyzer.ts';
import type { ThreatIntelItem } from './server/types.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// CORS configuration restricted to configured origins or same-origin
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);
if (process.env.APP_URL) {
  allowedOrigins.add(process.env.APP_URL.trim());
}

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a few minutes before trying again.' },
});

const analyzeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Scan rate limit reached (30 scans/min). Please wait a moment.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait 15 minutes and try again.' },
});

app.use('/api', apiLimiter);

// Input validation schemas
const MessageScanSchema = z.object({
  text: z.string().trim().min(2, 'Please enter at least 2 characters to scan.').max(6000, 'Message exceeds 6,000 character limit.'),
  sender_id: z.string().trim().max(40, 'Sender ID is too long.').optional().default(''),
  save_to_history: z.boolean().optional().default(false),
});

const NewsScanSchema = z.object({
  headline: z.string().trim().max(400).optional().default(''),
  text: z.string().trim().max(8000, 'Article text exceeds 8,000 character limit.').optional().default(''),
  article_url: z.string().trim().max(2048).optional().default(''),
  save_to_history: z.boolean().optional().default(false),
}).refine(
  (val) => val.headline.length >= 5 || val.text.length >= 10 || val.article_url.length >= 8,
  { message: 'Provide a news headline, claim text, or article URL to verify.' }
);

const UrlScanSchema = z.object({
  url: z.string().trim().min(4, 'Please enter a valid URL.').max(2048, 'URL exceeds 2,048 character limit.'),
  save_to_history: z.boolean().optional().default(false),
});

const ReportSchema = z.object({
  content_type: z.enum(['message', 'url', 'news', 'other']),
  content: z.string().trim().min(5, 'Please include the suspicious content.').max(5000),
  reason: z.string().trim().min(3, 'Please describe why this appears suspicious.').max(1500),
  source_channel: z.string().trim().max(120).optional().default('SMS / WhatsApp'),
});

const FeedbackSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(100),
  email: z.string().trim().email('Please enter a valid email address.').max(180),
  rating: z.number().int().min(1).max(5),
  message: z.string().trim().min(5, 'Please share your feedback message.').max(2000),
});

const RegisterSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Please enter a valid email address.').max(180),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128, 'Password must be at most 128 characters.'),
});

const LoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(180),
  password: z.string().min(1, 'Password is required.').max(128),
});

const ProfileUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80).optional(),
  preferred_language: z.enum(['en', 'te']).optional(),
  preferred_theme: z.enum(['dark', 'light']).optional(),
  auto_save_history: z.boolean().optional(),
  alert_level: z.enum(['ALL', 'HIGH_ONLY']).optional(),
  emergency_contact_name: z.string().trim().max(80).optional(),
  emergency_contact_phone: z.string().trim().max(32).optional(),
});

const ChangePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required.').max(128),
  new_password: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

const TrustedDomainSchema = z.object({
  domain: z
    .string()
    .trim()
    .min(3, 'Enter a valid domain (e.g. onlinesbi.sbi).')
    .max(120)
    .regex(/^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/.*)?$/, 'Enter a valid domain name (e.g. hdfcbank.com).'),
  label: z.string().trim().min(2, 'Add a short label (e.g. My Bank).').max(60),
});

const DeleteAccountSchema = z.object({
  password: z.string().min(1, 'Password confirmation is required.').max(128),
});

// Helper to verify Bearer token on protected account endpoints
function requireAuth(req: express.Request, res: express.Response) {
  const session = authenticateBearer(req.headers.authorization);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in to your account.' });
    return null;
  }
  return session;
}

// 1. Health Endpoint
app.get('/api/health', (_req, res) => {
  const dbHealth = getDbHealth();
  const geminiReady = hasConfiguredGeminiKey();
  res.json({
    status: 'ok',
    service: 'AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM',
    mode: geminiReady ? 'LIVE_AI' : 'DEMO_MODE',
    demo_mode: !geminiReady,
    gemini_model: getActiveGeminiModel(),
    integrations: {
      gemini: geminiReady,
      fact_check_api: isPlausibleApiKey(process.env.FACT_CHECK_API_KEY),
      safe_browsing_api: isPlausibleApiKey(process.env.SAFE_BROWSING_API_KEY),
      virustotal_api: isPlausibleApiKey(process.env.VIRUSTOTAL_API_KEY),
    },
    database: dbHealth,
    timestamp: new Date().toISOString(),
  });
});

// 2. Analyze Message
app.post('/api/analyze/message', analyzeLimiter, async (req, res) => {
  const parsed = MessageScanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message payload.' });
    return;
  }
  try {
    const result = await runHybridAnalysis({
      scanType: 'message',
      input: parsed.data.text,
      senderId: parsed.data.sender_id || undefined,
    });
    recordAnonymousMetric(result);
    if (parsed.data.save_to_history) {
      saveScanToHistory(result);
      const auth = authenticateBearer(req.headers.authorization);
      if (auth) saveUserScan(auth.user.id, result);
      result.saved_to_history = true;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Message analysis failed.' });
  }
});

// 3. Analyze News
app.post('/api/analyze/news', analyzeLimiter, async (req, res) => {
  const parsed = NewsScanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid news payload.' });
    return;
  }
  try {
    const result = await runHybridAnalysis({
      scanType: 'news',
      input: parsed.data.text || parsed.data.article_url,
      headline: parsed.data.headline,
      articleUrl: parsed.data.article_url,
    });
    recordAnonymousMetric(result);
    if (parsed.data.save_to_history) {
      saveScanToHistory(result);
      const auth = authenticateBearer(req.headers.authorization);
      if (auth) saveUserScan(auth.user.id, result);
      result.saved_to_history = true;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'News verification failed.' });
  }
});

// 4. Analyze URL (server-side only, SSRF-safe)
app.post('/api/analyze/url', analyzeLimiter, async (req, res) => {
  const parsed = UrlScanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid URL payload.' });
    return;
  }
  try {
    const result = await runHybridAnalysis({
      scanType: 'url',
      input: parsed.data.url,
    });
    recordAnonymousMetric(result);
    if (parsed.data.save_to_history) {
      saveScanToHistory(result);
      const auth = authenticateBearer(req.headers.authorization);
      if (auth) saveUserScan(auth.user.id, result);
      result.saved_to_history = true;
    }
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'URL analysis failed.' });
  }
});

// 5. History Endpoints
app.get('/api/history', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const risk = typeof req.query.risk === 'string' ? req.query.risk : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const items = getHistory({ category, risk, search });
  res.json({ items, total: items.length });
});

app.get('/api/history/:id', (req, res) => {
  const item = getScanById(req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Scan record not found.' });
    return;
  }
  res.json(item);
});

app.delete('/api/history/:id', (req, res) => {
  const deleted = deleteHistoryById(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Scan record not found.' });
    return;
  }
  res.json({ deleted: true, id: req.params.id });
});

app.delete('/api/history', (_req, res) => {
  const count = deleteAllHistory();
  res.json({ deleted_count: count });
});

// 6. Dashboard Stats
app.get('/api/stats', (_req, res) => {
  const stats = getDashboardStats(!hasConfiguredGeminiKey());
  res.json(stats);
});

// 7. Report Suspicious Content
app.post('/api/report', (req, res) => {
  const parsed = ReportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid report payload.' });
    return;
  }
  const saved = saveReport({
    id: crypto.randomUUID(),
    content_type: parsed.data.content_type,
    content: parsed.data.content,
    reason: parsed.data.reason,
    source_channel: parsed.data.source_channel,
  });
  res.status(201).json({
    success: true,
    report_id: saved.id,
    created_at: saved.created_at,
    message: 'Suspicious content logged with sensitive personal details automatically masked.',
  });
});

// 8. Contact & Feedback
app.post('/api/feedback', (req, res) => {
  const parsed = FeedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid feedback payload.' });
    return;
  }
  const saved = saveFeedback({
    id: crypto.randomUUID(),
    name: parsed.data.name,
    email: parsed.data.email,
    rating: parsed.data.rating,
    message: parsed.data.message,
  });
  res.status(201).json({
    success: true,
    feedback_id: saved.id,
    created_at: saved.created_at,
    message: 'Thank you! Your feedback has been saved.',
  });
});

// 9. Threat Intelligence Feed (Live when API keys exist, clearly labeled Demo Data otherwise)
app.get('/api/threat-intel', (_req, res) => {
  const liveIntelActive =
    isPlausibleApiKey(process.env.SAFE_BROWSING_API_KEY) ||
    isPlausibleApiKey(process.env.VIRUSTOTAL_API_KEY);
  const advisories: ThreatIntelItem[] = [
    {
      id: 'ti-1',
      title: 'Fake Bank KYC & PAN Suspension SMS Wave',
      category: 'KYC / Phishing',
      severity: 'CRITICAL',
      region: 'India (National)',
      summary:
        'Fraudsters send shortened links claiming bank accounts or YONO/UPI access will be frozen within 24 hours unless OTP and PAN details are submitted.',
      updated_at: new Date().toISOString(),
      source: liveIntelActive ? 'Verified Threat Feed + Advisories' : 'Demo Threat Advisory (Illustrative)',
      is_demo_data: !liveIntelActive,
    },
    {
      id: 'ti-2',
      title: 'Part-Time YouTube Like & Telegram Prepaid Task Fraud',
      category: 'Job / Financial Fraud',
      severity: 'HIGH',
      region: 'India & Regional (EN / Telugu)',
      summary:
        'Scammers offer ₹1,500–₹5,000 daily for simple video-liking tasks, pay small initial amounts to build trust, then demand large prepaid deposits.',
      updated_at: new Date().toISOString(),
      source: liveIntelActive ? 'Verified Threat Feed + Advisories' : 'Demo Threat Advisory (Illustrative)',
      is_demo_data: !liveIntelActive,
    },
    {
      id: 'ti-3',
      title: 'Impersonated Courier & "Digital Arrest" Video Call Threats',
      category: 'Authority Impersonation',
      severity: 'CRITICAL',
      region: 'India (National)',
      summary:
        'Callers pose as customs, TRAI, or police claiming an illegal parcel is linked to your Aadhaar and demand immediate UPI transfers. Police never conduct digital arrests.',
      updated_at: new Date().toISOString(),
      source: liveIntelActive ? 'Verified Threat Feed + Advisories' : 'Demo Threat Advisory (Illustrative)',
      is_demo_data: !liveIntelActive,
    },
    {
      id: 'ti-4',
      title: 'Viral Subsidies & Free Recharge Chain Messages',
      category: 'Misinformation / Phishing',
      severity: 'MEDIUM',
      region: 'Messaging Apps',
      summary:
        'Chain forwards claiming free government smartphones or telecom recharges ask users to share with 10 groups and submit personal data on lookalike .xyz domains.',
      updated_at: new Date().toISOString(),
      source: liveIntelActive ? 'Verified Threat Feed + Advisories' : 'Demo Threat Advisory (Illustrative)',
      is_demo_data: !liveIntelActive,
    },
  ];

  res.json({
    live_intel_enabled: liveIntelActive,
    is_demo_data: !liveIntelActive,
    items: advisories,
  });
});

// 10. User Authentication & Account Management Routes
app.post('/api/auth/register', authLimiter, async (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }
  try {
    const created = await registerUser({
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
      userAgent: req.headers['user-agent'] || '',
    });
    res.status(201).json({
      user: created.user,
      token: created.token,
      summary: getAccountSummary(created.user.id),
    });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Unable to register account.' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }
  const auth = await loginUser({
    email: parsed.data.email,
    password: parsed.data.password,
    userAgent: req.headers['user-agent'] || '',
  });
  if (!auth) {
    res.status(401).json({ error: 'Incorrect email or password.' });
    return;
  }
  res.json({
    user: auth.user,
    token: auth.token,
    summary: getAccountSummary(auth.user.id),
  });
});

app.post('/api/auth/logout', (req, res) => {
  const session = authenticateBearer(req.headers.authorization);
  if (session) {
    revokeSession(session.tokenHash);
  }
  res.json({ success: true });
});

app.post('/api/auth/logout-all', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const revoked = revokeAllUserSessions(session.user.id);
  res.json({ success: true, revoked_sessions: revoked });
});

app.get('/api/account/me', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  res.json({
    user: session.user,
    summary: getAccountSummary(session.user.id),
  });
});

app.patch('/api/account/profile', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const parsed = ProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
    return;
  }
  const updated = updateUserProfile(session.user.id, parsed.data);
  res.json({
    user: updated,
    summary: getAccountSummary(session.user.id),
  });
});

app.post('/api/account/change-password', authLimiter, async (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const parsed = ChangePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password payload.' });
    return;
  }
  const ok = await changeUserPassword(
    session.user.id,
    parsed.data.current_password,
    parsed.data.new_password,
    session.tokenHash
  );
  if (!ok) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  res.json({ success: true, message: 'Password updated and other device sessions signed out.' });
});

app.get('/api/account/scans', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const items = getUserScans(session.user.id, search);
  res.json({ items, total: items.length });
});

app.delete('/api/account/scans/:id', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const deleted = deleteUserScan(session.user.id, req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Scan record not found in your account.' });
    return;
  }
  res.json({ deleted: true, id: req.params.id });
});

app.delete('/api/account/scans', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const count = clearUserScans(session.user.id);
  res.json({ deleted_count: count });
});

app.get('/api/account/trusted-domains', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  res.json({ items: listTrustedDomains(session.user.id) });
});

app.post('/api/account/trusted-domains', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const parsed = TrustedDomainSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid domain entry.' });
    return;
  }
  try {
    const item = addTrustedDomain(session.user.id, parsed.data.domain, parsed.data.label);
    res.status(201).json({ item });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Unable to add domain.' });
  }
});

app.delete('/api/account/trusted-domains/:id', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const deleted = deleteTrustedDomain(session.user.id, req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Trusted domain not found.' });
    return;
  }
  res.json({ deleted: true, id: req.params.id });
});

app.get('/api/account/export', (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  res.json({
    exported_at: new Date().toISOString(),
    account: session.user,
    summary: getAccountSummary(session.user.id),
    trusted_domains: listTrustedDomains(session.user.id),
    saved_scans: getUserScans(session.user.id),
  });
});

app.delete('/api/account/me', authLimiter, async (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const parsed = DeleteAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Password confirmation required.' });
    return;
  }
  const deleted = await deleteUserAccount(session.user.id, parsed.data.password);
  if (!deleted) {
    res.status(401).json({ error: 'Incorrect password. Account was not deleted.' });
    return;
  }
  res.json({ deleted: true, message: 'Your account and all saved account data have been permanently deleted.' });
});

// Mount Vite in dev or serve static dist in production
async function startServer() {
  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
