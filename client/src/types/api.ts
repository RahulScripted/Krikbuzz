import type { BallMessage, OverIntroMessage } from './messages';

export type Ball = BallMessage;

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'fan' | 'admin';
}

export interface Session {
  token: string;
  user: User;
}

export interface MatchDetail {
  id: string;
  teamA: string;
  teamB: string;
  status: 'scheduled' | 'live' | 'paused' | 'completed';
  cycle: number;
  oversPerInnings: number;
  lastSeq: number;
  cycleStartSeq: number;
  nextDelivery?: OverIntroMessage | null;
  squads: Record<string, { id: number; name: string; bowlingStyle?: string | null; battingHand?: 'right' | 'left' }[]>;
}

export interface ChatMessageView {
  type: 'chat';
  id: number;
  matchId: string;
  user: { id: string; name: string };
  text: string;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  picks: number;
  scored: number;
  exact: number;
}

export type TeamVoteKind = 'winner' | 'favorite';
export type TeamSide = 'A' | 'B';
export interface TeamVoteSnapshot {
  cycle: number;
  result: { winner: TeamSide | null } | null;
  outcome: { A: number; B: number; total: number; percentA: number; percentB: number };
  favorite: { A: number; B: number; total: number; percentA: number; percentB: number; voters?: { A: string[]; B: string[] } };
  myVotes: Partial<Record<TeamVoteKind, { team: TeamSide; points: number | null }>>;
  winnerPoints: number;
}

export interface InningsSummaryView {
  innings: number;
  summary: string;
  highlights: string[];
}

export type MatchTab =
  | 'live'
  | 'scorecard'
  | 'squads'
  | 'overs'
  | 'graphs'
  | 'predictions'
  | 'tournament'
  | 'past'
  | 'chat'
  | 'info';

export type BannerTone = 'four' | 'six' | 'wicket' | 'win';

export interface CelebrationBanner {
  id: number;
  tone: BannerTone;
  title: string;
  subtitle: string;
}
