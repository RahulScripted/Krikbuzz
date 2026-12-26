import type { ChatMessageView, InningsSummaryView, LeaderboardEntry, MatchDetail, Session, TeamSide, TeamVoteKind, TeamVoteSnapshot, User } from '@/types/api';
import { decryptAuthPayload, encryptAuthPayload } from './authCrypto';

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '').replace(/\/api$/, '');

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function friendlyError(status: number, serverMessage?: unknown): string {
  if (status === 0) return 'We lost the connection to the score desk. Check your connection and try again.';
  if (status === 400) return 'That request did not go through. Check the details and try again.';
  if (status === 401 && typeof serverMessage === 'string') return serverMessage;
  if (status === 401) return 'Your sign-in has expired. Log in again to rejoin the match.';
  if (status === 403 && typeof serverMessage === 'string') return serverMessage;
  if (status === 403) return 'You cannot use that match feature right now.';
  if (status === 404) return 'We could not find that match detail. Refresh and try again.';
  if (status === 409) return 'That play has changed. Refresh the match and try again.';
  if (status === 422 && typeof serverMessage === 'string') return serverMessage;
  if (status === 429 && typeof serverMessage === 'string') return serverMessage;
  if (status === 429) return 'There have been a few too many requests. Take a short breather and try again.';
  if (status >= 500) return 'The live score desk is having a brief interruption. Your match is safe; try again shortly.';
  return 'That did not go as planned. Please try again.';
}

async function request<T>(path: string, options: { token?: string; body?: unknown; method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE' } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, 'Can’t reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, friendlyError(res.status, data?.message));
  }
  return data as T;
}

export type AssistantCard =
  | {
      kind: 'venue';
      stadium: string;
      city: string;
      capacity: string;
      ends: string;
      series: string;
      time: string;
      umpires: string;
      thirdUmpire: string;
      referee: string;
    }
  | {
      kind: 'live';
      teamA: string;
      teamB: string;
      battingTeam: string;
      runs: number;
      wickets: number;
      overs: string;
      target: number | null;
      result: string | null;
      venue: string;
      innings?: Array<{ battingTeam: string; runs: number; wickets: number; overs: string }>;
    }
  | {
      kind: 'past';
      items: Array<{
        id: number;
        label: string;
        teamA: string;
        teamB: string;
        scoreA: string;
        scoreB: string;
        winner: string | null;
        result: string;
        mvpName: string | null;
        mvpStat: string | null;
      }>;
    }
  | {
      kind: 'poll';
      teamA: string;
      teamB: string;
      outcome: { A: number; B: number; total: number; percentA: number; percentB: number };
      favorite: { A: number; B: number; total: number; percentA: number; percentB: number };
    }
  | {
      kind: 'leaderboard';
      items: Array<{ rank: number; name: string; points: number; exact: number; scored: number }>;
    }
  | {
      kind: 'standings';
      groupA: Array<{ short: string; name: string; played: number; won: number; lost: number; points: number; nrr: number }>;
      groupB: Array<{ short: string; name: string; played: number; won: number; lost: number; points: number; nrr: number }>;
    }
  | {
      kind: 'topScorer';
      name: string;
      team: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      strikeRate: string;
    };

export const api = {
  match: (id: string) => request<MatchDetail>(`/matches/${encodeURIComponent(id)}`),
  pastTournaments: () => request<{
    tournaments: Array<{
      id: number;
      seasonNumber: number;
      champion: string;
      runnerUp: string;
      thirdPlace: string | null;
      mvpName: string | null;
      mvpStat: string | null;
      completedAt: string;
      groupA: Array<{ team: { name: string; short: string }; played: number; won: number; lost: number; points: number; nrr: number }>;
      groupB: Array<{ team: { name: string; short: string }; played: number; won: number; lost: number; points: number; nrr: number }>;
      fixtures: Array<{
        id: number;
        stage: 'group' | 'semi' | 'third' | 'final';
        label: string;
        teamA: string | null;
        teamB: string | null;
        homeRuns: number | null;
        homeWickets: number | null;
        awayRuns: number | null;
        awayWickets: number | null;
        winner: string | null;
        resultText: string | null;
        mvpName: string | null;
        mvpStat: string | null;
        status: 'upcoming' | 'live' | 'completed';
      }>;
    }>;
  }>('/tournament/past'),
  tournament: () => request<{
    teams: Array<{ id: string; name: string; short: string; group: 'A' | 'B'; color: string }>;
    fixtures: Array<{
      id: number;
      stage: 'group' | 'semi' | 'third' | 'final';
      groupId: 'A' | 'B' | null;
      label: string;
      teamA: string | null;
      teamB: string | null;
      homeRuns: number | null;
      homeWickets: number | null;
      homeOvers: number | null;
      awayRuns: number | null;
      awayWickets: number | null;
      awayOvers: number | null;
      winner: string | null;
      resultText: string | null;
      mvpName: string | null;
      mvpStat: string | null;
      topBatterName: string | null;
      topBatterStat: string | null;
      topBowlerName: string | null;
      topBowlerStat: string | null;
      cycle: number | null;
      status: 'upcoming' | 'live' | 'completed';
    }>;
    groupA: Array<{
      team: { id: string; name: string; short: string; group: 'A' | 'B'; color: string };
      played: number; won: number; lost: number; points: number; nrr: number; qualified: boolean;
    }>;
    groupB: Array<{
      team: { id: string; name: string; short: string; group: 'A' | 'B'; color: string };
      played: number; won: number; lost: number; points: number; nrr: number; qualified: boolean;
    }>;
    activeFixture: { id: number; label: string; teamA: string | null; teamB: string | null } | null;
    champion: string | null;
    runnerUp: string | null;
    thirdPlace: string | null;
  }>('/tournament'),
  fixtureDetails: (id: number) => request<{
    fixture: {
      id: number;
      stage: 'group' | 'semi' | 'third' | 'final';
      groupId: 'A' | 'B' | null;
      label: string;
      teamA: string | null;
      teamB: string | null;
      homeRuns: number | null;
      homeWickets: number | null;
      homeOvers: number | null;
      awayRuns: number | null;
      awayWickets: number | null;
      awayOvers: number | null;
      winner: string | null;
      resultText: string | null;
      mvpName: string | null;
      mvpStat: string | null;
      topBatterName: string | null;
      topBatterStat: string | null;
      topBowlerName: string | null;
      topBowlerStat: string | null;
      cycle: number | null;
      status: 'upcoming' | 'live' | 'completed';
    };
    squads: {
      A: Array<{ id: number; name: string; bowlingStyle: string | null; battingHand: 'right' | 'left' }>;
      B: Array<{ id: number; name: string; bowlingStyle: string | null; battingHand: 'right' | 'left' }>;
    };
    cards: Array<import('./scorecard').InningsCard>;
    balls: Array<{
      seq: number;
      innings: 1 | 2;
      over: number;
      ballInOver: number;
      runsBat: number;
      extrasType: 'wide' | 'noball' | 'bye' | 'legbye' | 'penalty' | null;
      extrasRuns: number;
      wicket: 'bowled' | 'caught' | 'lbw' | 'runout' | 'stumped' | null;
      isLegal: boolean;
      batterName: string;
      bowlerName: string;
      bowlerStyle: string | null;
      commentary: string;
    }>;
  }>(`/tournament/fixtures/${id}/details`),
  commentary: (
    id: string,
    since: number,
    cycle: number,
    opts?: { innings?: number; over?: number; latestOver?: boolean },
  ) => {
    const q = new URLSearchParams({ since: String(since), cycle: String(cycle) });
    if (opts?.innings !== undefined) q.set('innings', String(opts.innings));
    if (opts?.over !== undefined) q.set('over', String(opts.over));
    if (opts?.latestOver) q.set('latestOver', '1');
    return request<{ commentary: { seq: number; text: string }[] }>(
      `/matches/${encodeURIComponent(id)}/commentary?${q.toString()}`,
    );
  },
  signup: async (body: { email: string; password: string; name: string }) =>
    decryptAuthPayload<Session>(await request<Session | { payload: string }>('/auth/signup', { body: await encryptAuthPayload(body) })),
  login: async (body: { email: string; password: string }) =>
    decryptAuthPayload<Session>(await request<Session | { payload: string }>('/auth/login', { body: await encryptAuthPayload(body) })),
  logout: (token: string) => request<{ ok: boolean }>('/auth/logout', { token, body: {} }),
  verifyAdminBirthday: (token: string, birthday: string) =>
    request<{ ok: boolean }>('/auth/admin-security-check', { token, body: { birthday } }),
  forgotPassword: async (email: string) =>
    decryptAuthPayload<{ ok: boolean; message: string }>(
      await request<{ ok: boolean; message: string } | { payload: string }>('/auth/forgot-password', {
        body: await encryptAuthPayload({ email }),
      }),
    ),
  resetPassword: async (body: { email: string; otp: string; newPassword: string } | { token: string; newPassword: string }) =>
    decryptAuthPayload<{ ok: boolean; message: string }>(
      await request<{ ok: boolean; message: string } | { payload: string }>('/auth/reset-password', {
        body: await encryptAuthPayload(body),
      }),
    ),
  me: (token: string) => request<{ user: User }>('/auth/me', { token }),
  updateProfile: async (token: string, body: { name: string; email: string; currentPassword?: string }) =>
    decryptAuthPayload<Session>(
      await request<Session | { payload: string }>('/auth/profile', {
        method: 'PATCH',
        token,
        body: await encryptAuthPayload(body),
      }),
    ),
  changePassword: async (token: string, body: { currentPassword: string; newPassword: string }) =>
    decryptAuthPayload<{ ok: boolean }>(
      await request<{ ok: boolean } | { payload: string }>('/auth/password', {
        method: 'PATCH',
        token,
        body: await encryptAuthPayload(body),
      }),
    ),
  leaderboard: (id: string, scope: 'match' | 'all' = 'match') =>
    request<{ cycle: number; leaderboard: LeaderboardEntry[] }>(
      `/matches/${encodeURIComponent(id)}/leaderboard?scope=${scope}`,
    ),
  teamVotes: (id: string, token?: string) => request<TeamVoteSnapshot>(`/matches/${encodeURIComponent(id)}/team-votes`, { token }),
  voteTeam: (id: string, token: string, kind: TeamVoteKind, team: TeamSide) =>
    request<TeamVoteSnapshot>(`/matches/${encodeURIComponent(id)}/team-votes`, { token, body: { kind, team } }),
  inningsSummaries: (id: string) =>
    request<{ cycle: number; summaries: InningsSummaryView[] }>(`/matches/${encodeURIComponent(id)}/summaries`),
  predict: (id: string, token: string, body: { innings: number; over: number; bucket: '0-5' | '6-10' | '11+' }) =>
    request<{ prediction: { over: number; bucket: string }; cycle: number }>(
      `/matches/${encodeURIComponent(id)}/predictions`,
      { token, body },
    ),
  chatHistory: (id: string) => request<{ messages: ChatMessageView[] }>(`/matches/${encodeURIComponent(id)}/chat`),
  sendChat: (id: string, token: string, text: string) =>
    request<{ message: ChatMessageView }>(`/matches/${encodeURIComponent(id)}/chat`, { token, body: { text } }),
  ask: (id: string, token: string, question: string) =>
    request<{ answer: string }>(`/matches/${encodeURIComponent(id)}/ask`, { token, body: { question } }),
  assistant: (question: string, matchId?: string) =>
    request<{ answer: string; source?: string; card?: AssistantCard }>('/assistant', { body: { question, matchId } }),
  simulate: (id: string, token: string, body: { action: 'start' | 'stop' | 'reset' | 'speed'; intervalMs?: number }) =>
    request<{ simulator: { running: boolean; intervalMs: number } }>(
      `/matches/${encodeURIComponent(id)}/simulate`,
      { token, body },
    ),
};
