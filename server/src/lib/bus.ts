import { EventEmitter } from 'node:events';
import type { BallMessage } from '../match/messages.js';
import type { BatterIntroMessage, OverIntroMessage } from '../match/messages.js';
import type { ChatMessage } from '../social/rules.js';

/**
 * In-process event bus. With one instance this is all fan-out needs;
 * with REDIS_URL set (G1) a Redis-backed bus with the same shape replaces it.
 */
export interface TossEvent {
  matchId: string;
  cycle: number;
  winner: string;
  decision: 'bat' | 'field';
  announcement: string;
  summary: string;
  startsAt: string;
}

export interface BusEvents {
  ball: [BallMessage];
  cycle: [{ matchId: string; cycle: number }];
  status: [{ matchId: string; paused: boolean }];
  delay: [{ matchId: string; reason: DelayReason; endsAt: string }];
  toss: [TossEvent];
  overIntro: [OverIntroMessage];
  batterIntro: [BatterIntroMessage];
  chat: [ChatMessage];
  chatRemoved: [{ matchId: string; userId: string }];
  commentary: [{ matchId: string; seq: number; text: string }];
  leaderboard: [{ matchId: string; cycle: number; innings: number; over: number; bucket: string }];
  inningsSummary: [{ matchId: string; cycle: number; innings: number; summary: string; highlights: string[] }];
}

export type DelayReason = 'drinks' | 'injury' | 'tea' | 'strategic' | 'innings' | 'celebration' | 'announcement' | 'toss' | 'drs';

export class Bus extends EventEmitter<BusEvents> {
  constructor() {
    super();
    this.setMaxListeners(0);
  }

  onLocal<E extends keyof BusEvents>(event: E, listener: (...args: BusEvents[E]) => void): this {
    return this.on(event as any, listener as (...args: any[]) => void);
  }
}
