import type { Ball, ChatMessageView } from '@/types/api';
import type { BatterIntroMessage, OverIntroMessage } from '@/types/messages';

export type Connection = 'connecting' | 'live' | 'reconnecting';
export type DelayReason = 'drinks' | 'injury' | 'tea' | 'strategic' | 'innings' | 'celebration' | 'announcement' | 'toss' | 'drs';

export interface TossMessage {
  cycle: number;
  winner: string;
  decision: 'bat' | 'field';
  announcement: string;
  summary: string;
  startsAt: string;
}

const SILENCE_MS = 20_000;
const MAX_BACKOFF_MS = 10_000;

interface Options {
  matchId: string;
  since: number;
  onBalls: (balls: Ball[]) => void;
  onConnection: (state: Connection) => void;
  onPaused: (paused: boolean) => void;
  onDelay: (delay: { reason: DelayReason; endsAt: string } | null) => void;
  onToss?: (toss: TossMessage | null) => void;
  /** The server's history is behind ours, so what we hold is no longer valid. */
  onReset: () => void;
  /** A new fan-chat message arrives on the same socket. */
  onChat?: (message: ChatMessageView) => void;
  onChatRemoved?: (userId: string) => void;
  onCommentary?: (message: { seq: number; text: string }) => void;
  onOverIntro?: (message: OverIntroMessage) => void;
  onBatterIntro?: (message: BatterIntroMessage) => void;
  onLeaderboard?: () => void;
  url?: string;
}

/**
 * Keeps one WebSocket open and hands over every ball once, in order.
 * Reconnects with the last seen seq so the server replays whatever was missed.
 */
export class LiveFeed {
  private ws: WebSocket | null = null;
  private last: number;
  private lastCycle: number | null = null;
  private attempts = 0;
  private stopped = false;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private silenceTimer?: ReturnType<typeof setTimeout>;
  private flushTimer?: ReturnType<typeof setTimeout>;
  private buffer: Ball[] = [];

  constructor(private o: Options) {
    this.last = o.since;
    this.connect();
  }

  wake = (): void => {
    if (!this.stopped && !this.ws) this.connect();
  };

  stop(): void {
    this.stopped = true;
    clearTimeout(this.flushTimer);
    this.drop();
  }

  private connect(): void {
    clearTimeout(this.retryTimer);
    this.o.onConnection(this.attempts ? 'reconnecting' : 'connecting');
    const envWs =
      (import.meta.env.VITE_WS_URL ?? '').replace(/\/+$/, '') ||
      (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '').replace(/\/api$/, '').replace(/^http/, 'ws');
    const base = this.o.url ?? (envWs || location.origin.replace(/^http/, 'ws'));
    const ws = new WebSocket(`${base}/ws?matchId=${encodeURIComponent(this.o.matchId)}&since=${this.last}`);
    this.ws = ws;
    this.watchSilence();
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.watchSilence();
      try {
        this.receive(JSON.parse(String(e.data)));
      } catch {
        // Ignore malformed non-JSON frames from intermediaries.
      }
    };
    ws.onclose = () => {
      if (ws === this.ws) this.retry();
    };
  }

  private receive(
    msg: {
      type: string; lastSeq?: number; paused?: boolean; reason?: DelayReason; endsAt?: string; seq?: number; text?: string;
      delay?: { reason: DelayReason; endsAt: string } | null;
      toss?: TossMessage | null;
    } | Ball,
  ): void {
    if (msg.type === 'welcome' || msg.type === 'status') {
      this.o.onPaused(!!(msg as { paused?: boolean }).paused);
      // A fan who joins mid-break still learns about it.
      const welcomeDelay = (msg as { delay?: { reason: DelayReason; endsAt: string } | null }).delay;
      if (welcomeDelay) this.o.onDelay(welcomeDelay);
      const welcomeToss = (msg as { toss?: TossMessage | null }).toss;
      if (welcomeToss) this.o.onToss?.(welcomeToss);
    }
    if (msg.type === 'toss') {
      this.o.onToss?.(msg as unknown as TossMessage);
      return;
    }
    if (msg.type === 'chat') {
      this.o.onChat?.(msg as ChatMessageView);
      return;
    }
    if (msg.type === 'chatRemoved') {
      const removed = msg as { userId?: string };
      if (typeof removed.userId === 'string') this.o.onChatRemoved?.(removed.userId);
      return;
    }
    if (msg.type === 'commentary') {
      if (Number.isInteger(msg.seq) && typeof msg.text === 'string') {
        this.o.onCommentary?.({ seq: msg.seq!, text: msg.text });
      }
      return;
    }
    if (msg.type === 'overIntro') {
      this.o.onOverIntro?.(msg as OverIntroMessage);
      return;
    }
    if (msg.type === 'batterIntro') {
      this.o.onBatterIntro?.(msg as BatterIntroMessage);
      return;
    }
    if (msg.type === 'leaderboard') {
      this.o.onLeaderboard?.();
      return;
    }
    if (msg.type === 'delay') {
      const d = msg as { reason: DelayReason; endsAt: string };
      this.o.onDelay({ reason: d.reason, endsAt: d.endsAt });
      return;
    }
    if (msg.type === 'welcome') {
      if ((msg as { lastSeq: number }).lastSeq < this.last) {
        this.stop();
        this.o.onReset();
        return;
      }
      this.attempts = 0;
      this.o.onConnection('live');
    }
    if (msg.type !== 'ball') return;
    this.o.onDelay(null);
    const ball = msg as Ball;
    if (ball.seq <= this.last) return;
    if (ball.seq !== this.last + 1 && ball.cycle === this.lastCycle) {
      this.retry();
      return;
    }
    this.last = ball.seq;
    this.lastCycle = ball.cycle;
    this.buffer.push(ball);
    this.flushTimer ??= setTimeout(() => {
      this.flushTimer = undefined;
      this.o.onBalls(this.buffer.splice(0));
    }, 30);
  }

  private retry(): void {
    this.drop();
    this.o.onConnection('reconnecting');
    const delay = Math.min(MAX_BACKOFF_MS, 500 * 2 ** this.attempts++) * (0.5 + Math.random() / 2);
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }

  private drop(): void {
    clearTimeout(this.retryTimer);
    clearTimeout(this.silenceTimer);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  private watchSilence(): void {
    clearTimeout(this.silenceTimer);
    this.silenceTimer = setTimeout(() => this.retry(), SILENCE_MS);
  }
}
