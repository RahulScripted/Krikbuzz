import type { ExtrasType, WicketType } from '@/lib/engine';

/** One delivery as clients see it, on the WebSocket and from GET /balls. */
export interface BallMessage {
  type: 'ball';
  matchId: string;
  seq: number;
  cycle: number;
  innings: 1 | 2;
  over: number;
  ballInOver: number;
  isLegal: boolean;
  runsBat: number;
  extras: { type: ExtrasType; runs: number } | null;
  wicket: { type: WicketType; playerId: number; playerName: string } | null;
  batter: { id: number; name: string };
  nonStriker: { id: number; name: string };
  bowler: { id: number; name: string; bowlingStyle?: string | null };
  battingTeam: string;
  /** True when this delivery is a free hit. */
  freeHit: boolean;
  score: { runs: number; wickets: number; overs: string; runRate: number; target: number | null };
  createdAt: string;
}

export interface OverIntroMessage {
  type: 'overIntro';
  matchId: string;
  cycle: number;
  innings: 1 | 2;
  over: number;
  ballInOver: number;
  battingTeam: string;
  striker: { id: number; name: string };
  nonStriker: { id: number; name: string };
  bowler: { id: number; name: string; bowlingStyle: string | null };
}

export interface BatterIntroMessage {
  type: 'batterIntro'; matchId: string; cycle: number; innings: 1 | 2; over: number; ballInOver: number; afterSeq: number;
  batter: { id: number; name: string; battingHand: 'right' | 'left' };
}
