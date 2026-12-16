import type { Member, OfflineQueueItem, SystemState } from '../types';
import { handleLocalApiRequest } from './localBackend';

const TOKEN_KEY = 'eug_auth_token';
const CACHE_STATE_KEY = 'eug_cached_state';
const CACHE_USER_KEY = 'eug_cached_user';
const OFFLINE_QUEUE_KEY = 'eug_offline_queue';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getCachedState(): { user: Member | null; state: SystemState | null } {
  try {
    const userRaw = localStorage.getItem(CACHE_USER_KEY);
    const stateRaw = localStorage.getItem(CACHE_STATE_KEY);
    return {
      user: userRaw ? (JSON.parse(userRaw) as Member) : null,
      state: stateRaw ? (JSON.parse(stateRaw) as SystemState) : null,
    };
  } catch {
    return { user: null, state: null };
  }
}

export function setCachedState(user: Member | null, state: SystemState | null): void {
  if (user) {
    localStorage.setItem(CACHE_USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(CACHE_USER_KEY);
  }
  if (state) {
    localStorage.setItem(CACHE_STATE_KEY, JSON.stringify(state));
  } else {
    localStorage.removeItem(CACHE_STATE_KEY);
  }
}

export function getOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(items: OfflineQueueItem[]): void {
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
}

export function enqueueOfflineAction(item: Omit<OfflineQueueItem, 'id' | 'idempotencyKey' | 'createdAt'>): OfflineQueueItem[] {
  const queue = getOfflineQueue();
  const next: OfflineQueueItem = {
    ...item,
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [...queue, next];
  saveOfflineQueue(updated);
  return updated;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  if (token && token.startsWith('local:')) {
    return handleLocalApiRequest<T>(path, options, token);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
    });
  } catch {
    return handleLocalApiRequest<T>(path, options, token);
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? ((await response.json().catch(() => ({}))) as T & { error?: string })
    : ({} as T & { error?: string });

  // When hosted on static CDNs like Netlify, /api/* returns HTML 404 without JSON { error }
  if (response.status === 404 && !data.error) {
    return handleLocalApiRequest<T>(path, options, token);
  }

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export function formatKes(amount: number): string {
  return `KES ${amount.toLocaleString('en-KE')}`;
}

export function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-KE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
