import { randomDelivery, type Rng } from '../cricket/outcomes.js';
import { StaleStateError, type MatchService } from './service.js';

const POLL_MS = 500; // how often a standby instance looks for new balls
const STANDBY_TIMEOUT_MS = 240_000; // longer than the longest break, so a slow leader is not replaced
const MAX_DEMO_GAP_MS = 5000;
const BOWLER_INTRO_PAUSE_MS = 4000;
const BOUNDARY_PAUSE_MS = 2500;
const WICKET_PAUSE_MS = 5000;
const INNINGS_BREAK_MS = 60_000;
const IPL_STRATEGIC_TIMEOUT_MS = 150_000;

/**
 * Drives the always-live demo match at a predictable pace. No match event inserts a
 * long pause: deliveries use the configured pace, with IPL timeouts and bowler introductions.
 * Several instances may run at once; only one bowls.
 */
export class Simulator {
  private timer: NodeJS.Timeout | null = null;
  private looping = false;
  private inFlight: Promise<void> | null = null;
  private failures = 0;
  private standby = true;
  private lastBallSeenAt = 0;
  private lastIntroKey: string | null = null;

  constructor(
    private matches: MatchService,
    private matchId: string,
    private intervalMs: number,
    private rng: Rng = Math.random,
  ) {}

  status() {
    return {
      matchId: this.matchId,
      running: this.looping && !this.matches.isPaused(this.matchId),
      intervalMs: this.intervalMs,
    };
  }

  /** Resumes the match (for every instance) and makes sure this instance's loop is running. */
  async start(): Promise<void> {
    await this.matches.setPaused(this.matchId, false);
    if (this.looping) return;
    this.looping = true;
    this.standby = true; // listen first: another instance may already be bowling
    this.lastBallSeenAt = 0;
    this.schedule(POLL_MS);
  }

  /** Admin pause: stops the match on every instance until start() is called. */
  async stop(): Promise<void> {
    await this.matches.setPaused(this.matchId, true);
  }

  /** Shutdown: stops this instance only, after any ball being written has landed. */
  async halt(): Promise<void> {
    this.looping = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    await this.inFlight;
  }

  /** The admin speed control scales every gap between balls. */
  setInterval(ms: number): void {
    this.intervalMs = Math.min(MAX_DEMO_GAP_MS, Math.max(200, Math.round(ms)));
  }

  /** Abandons the current match and starts a fresh cycle (seq keeps increasing). */
  async reset(): Promise<void> {
    await this.matches.sync(this.matchId);
    await this.matches.startNextCycle(this.matchId);
  }

  private schedule(delay: number): void {
    if (!this.looping) return;
    this.timer = setTimeout(() => {
      this.inFlight = this.tick();
    }, delay);
  }

  private async tick(): Promise<void> {
    const started = Date.now();
    let next = POLL_MS;
    try {
      if (this.standby ? await this.shouldTakeOver() : true) {
        this.standby = false;
        if (this.matches.isFinished(this.matchId)) {
          await this.matches.startNextCycle(this.matchId);
          next = this.intervalMs;
        } else {
          const before = this.matches.phase(this.matchId);
          const intro = this.matches.nextDeliveryIntro(this.matchId);
          const introKey = `${intro.cycle}-${intro.innings}-${intro.over}`;
          if (introKey !== this.lastIntroKey) {
            this.matches.announceOverIntro(this.matchId);
            this.lastIntroKey = introKey;
            next = BOWLER_INTRO_PAUSE_MS;
          } else {
            const ball = await this.matches.recordDelivery(
              this.matchId,
              randomDelivery(this.rng, { freeHit: before.freeHit }),
            );
            const after = this.matches.phase(this.matchId);
            const timeoutOver = ball.isLegal && ball.ballInOver === 6 && (ball.over === 6 || ball.over === 14);
            if (after.innings !== ball.innings && !after.done) {
              this.matches.announceDelay(this.matchId, 'innings', INNINGS_BREAK_MS);
              next = INNINGS_BREAK_MS;
            } else if (timeoutOver && !after.done && after.innings === ball.innings) {
              this.matches.announceDelay(this.matchId, 'strategic', IPL_STRATEGIC_TIMEOUT_MS);
              next = IPL_STRATEGIC_TIMEOUT_MS;
            } else {
              const eventPause = ball.wicket ? WICKET_PAUSE_MS : ball.runsBat === 4 || ball.runsBat === 6 ? BOUNDARY_PAUSE_MS : 0;
              next = this.intervalMs + eventPause;
            }
          }
        }
        // Subtract the time the write took so the break holds its full length.
        next = Math.max(0, next - (Date.now() - started));
      }
      this.failures = 0;
    } catch (err) {
      if (err instanceof StaleStateError) {
        // Someone else bowled, reset or paused the match: step back and catch up.
        this.standby = true;
        this.lastBallSeenAt = Date.now();
        next = 0;
      } else {
        this.failures += 1;
        console.error(`[simulator] tick failed (${this.failures} in a row):`, (err as Error).message);
        next = Math.min(2000, 250 * this.failures);
      }
    }
    this.schedule(next);
  }

  private async shouldTakeOver(): Promise<boolean> {
    const newBalls = await this.matches.sync(this.matchId);
    if (newBalls > 0) this.lastBallSeenAt = Date.now();
    if (this.matches.isPaused(this.matchId)) return false;
    if (this.lastBallSeenAt === 0) return true; // nothing seen yet, so lead
    return Date.now() - this.lastBallSeenAt >= STANDBY_TIMEOUT_MS;
  }
}
