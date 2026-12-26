import { decryptAdminPayload, encryptAdminPayload } from './adminCrypto';

const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '').replace(/\/api$/, '');

export interface AdminOverview {
  onlineNow: number;
  apiHealth: {
    status: string;
    memoryMb: number;
    uptimeSeconds: number;
    totalRequests: number;
    errorCount: number;
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
  };
  dbHealth: { status: string; latencyMs: number };
  counts: {
    users: number;
    blockedUsers: number;
    predictions: number;
    chatMessages: number;
    chatBlocked: number;
    balls: number;
  };
  match: {
    id: string;
    teamA: string;
    teamB: string;
    status: string;
    cycle: number;
    score?: { runs: number; wickets: number; overs: string; battingTeam: string };
  } | null;
  simulator: { running: boolean; intervalMs: number } | null;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'fan' | 'admin';
  blocked: boolean;
  blockedReason: string | null;
  createdAt: string;
}

export interface AdminPrediction {
  id: string;
  userName: string;
  userEmail: string;
  innings: number;
  over: number;
  bucket: string;
  points: number | null;
  createdAt: string;
}

export interface AdminChat {
  id: number;
  userId: string;
  userName: string;
  text: string;
  status: string;
  reason: string | null;
  createdAt: string;
}

export interface AdminDiagnosticCheck {
  name: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
  latencyMs?: number;
}

export interface AdminDiagnostics {
  ok: boolean;
  checkedAt: string;
  summary: { passed: number; warned: number; failed: number; total: number };
  checks: AdminDiagnosticCheck[];
}

async function request<T>(path: string, token?: string | null, body?: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = {
    'X-Admin-Encrypted': '1',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body ? { 'Content-Type': 'application/json' } : {}),
  };
  const res = await fetch(`${API_BASE}/api/admin${path}`, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(await encryptAdminPayload(body)) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.error?.message || data?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return decryptAdminPayload<T>(data);
}

export interface AdminPagination {
  limit: number;
  offset: number;
  total: number;
}

export const adminApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: { id: string; name: string; email: string; role: string } }>('/login', null, { email, password }),
  overview: (token: string) => request<AdminOverview>('/overview', token),
  users: (token: string, limit = 200, offset = 0) =>
    request<{ users: AdminUser[]; pagination?: AdminPagination }>(`/users?limit=${limit}&offset=${offset}`, token),
  setBlocked: (token: string, userId: string, blocked: boolean, reason?: string) =>
    request<{ ok: boolean }>(`/users/${encodeURIComponent(userId)}/block`, token, { blocked, reason }),
  predictions: (token: string, limit = 100, offset = 0) =>
    request<{ predictions: AdminPrediction[]; pagination?: AdminPagination }>(`/predictions?limit=${limit}&offset=${offset}`, token),
  chat: (token: string, limit = 100, offset = 0) =>
    request<{ messages: AdminChat[]; pagination?: AdminPagination }>(`/chat?limit=${limit}&offset=${offset}`, token),
  deleteChat: (token: string, id: number) => request<{ ok: boolean }>(`/chat/${id}/delete`, token, {}),
  simulate: (token: string, action: 'start' | 'stop' | 'reset') =>
    request<{ ok: boolean }>('/simulate', token, { action }),
  diagnostics: (token: string) =>
    request<AdminDiagnostics>('/diagnostics', token, {}),
};
