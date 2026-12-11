import type {
  DashboardStats,
  HealthResponse,
  HistoryItem,
  ScanResult,
  ThreatIntelResponse,
} from '../types';
import { runOfflineLocalScan } from './offlineScanner';

let inMemoryAuthToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const authHeader: Record<string, string> = inMemoryAuthToken
    ? { Authorization: `Bearer ${inMemoryAuthToken}` }
    : {};
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...authHeader, ...(options?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getHealth: () => requestJson<HealthResponse>('/api/health'),

  analyzeMessage: async (
    text: string,
    save_to_history: boolean,
    sender_id?: string
  ): Promise<ScanResult> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return runOfflineLocalScan(text, 'message');
    }
    try {
      return await requestJson<ScanResult>('/api/analyze/message', {
        method: 'POST',
        body: JSON.stringify({ text, save_to_history, sender_id: sender_id?.trim() || undefined }),
      });
    } catch (err) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return runOfflineLocalScan(text, 'message');
      }
      throw err;
    }
  },

  analyzeNews: async (payload: {
    headline?: string;
    text?: string;
    article_url?: string;
    save_to_history: boolean;
  }): Promise<ScanResult> => {
    const combined = `${payload.headline || ''}\n${payload.text || payload.article_url || ''}`.trim();
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return runOfflineLocalScan(combined, 'news');
    }
    try {
      return await requestJson<ScanResult>('/api/analyze/news', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return runOfflineLocalScan(combined, 'news');
      }
      throw err;
    }
  },

  analyzeUrl: async (url: string, save_to_history: boolean): Promise<ScanResult> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return runOfflineLocalScan(url, 'url');
    }
    try {
      return await requestJson<ScanResult>('/api/analyze/url', {
        method: 'POST',
        body: JSON.stringify({ url, save_to_history }),
      });
    } catch (err) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return runOfflineLocalScan(url, 'url');
      }
      throw err;
    }
  },

  getHistory: (params?: { category?: string; risk?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.risk && params.risk !== 'all') qs.set('risk', params.risk);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{ items: HistoryItem[]; total: number }>(`/api/history${suffix}`);
  },

  getScanById: (id: string) => requestJson<ScanResult>(`/api/history/${encodeURIComponent(id)}`),

  deleteHistoryItem: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  clearAllHistory: () =>
    requestJson<{ deleted_count: number }>('/api/history', { method: 'DELETE' }),

  getStats: () => requestJson<DashboardStats>('/api/stats'),

  getThreatIntel: () => requestJson<ThreatIntelResponse>('/api/threat-intel'),

  submitReport: (payload: {
    content_type: 'message' | 'url' | 'news' | 'other';
    content: string;
    reason: string;
    source_channel?: string;
  }) =>
    requestJson<{ success: boolean; report_id: string; message: string }>('/api/report', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitFeedback: (payload: {
    name: string;
    email: string;
    rating: number;
    message: string;
  }) =>
    requestJson<{ success: boolean; feedback_id: string; message: string }>('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAccountScans: (search?: string) => {
    const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return requestJson<{ items: HistoryItem[]; total: number }>(`/api/account/scans${qs}`);
  },

  deleteAccountScan: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/account/scans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  clearAccountScans: () =>
    requestJson<{ deleted_count: number }>('/api/account/scans', { method: 'DELETE' }),

  getTrustedDomains: () =>
    requestJson<{ items: Array<{ id: string; domain: string; label: string; created_at: string }> }>(
      '/api/account/trusted-domains'
    ),

  addTrustedDomain: (domain: string, label: string) =>
    requestJson<{ item: { id: string; domain: string; label: string; created_at: string } }>(
      '/api/account/trusted-domains',
      {
        method: 'POST',
        body: JSON.stringify({ domain, label }),
      }
    ),

  deleteTrustedDomain: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(
      `/api/account/trusted-domains/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),

  exportAccountData: () => requestJson<Record<string, unknown>>('/api/account/export'),
};
