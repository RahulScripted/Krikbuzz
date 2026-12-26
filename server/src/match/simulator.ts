import { randomDelivery, type Rng } from '../cricket/outcomes.js';
import { StaleStateError, type MatchService } from './service.js';

const POLL_MS = 500; // how often a standby instance looks for new balls
const STANDBY_TIMEOUT_MS = 420_000; // longer than the longest break (5 min pre-match + buffer)
const MAX_DEMO_GAP_MS = 5000;
const BOWLER_INTRO_PAUSE_MS = 6500;
const DRS_PAUSE_MS = 6500;
const BOUNDARY_PAUSE_MS = 2500;
const WICKET_PAUSE_MS = 5000;
const INNINGS_BREAK_MS = 60_000;
const IPL_STRATEGIC_TIMEOUT_MS = 150_000;
const WIN_CELEBRATION_MS = 120_000; // 2 minutes full-screen celebration after a win
const ANNOUNCEMENT_MS = 60_000; // 1 min match announcement before the toss
const TOSS_WAIT_MS = 240_000; // 4 min after toss decision (5 min total before first ball)

type PreMatchPhase = 'none' | 'celebrating' | 'announced' | 'tossed' | 'ready';

/**
 * Drives the always-live demo match at a predictable pace:
 * win -> 2 min celebration -> next match announcement (1 min) -> toss -> 4 min wait -> first ball.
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
  private preMatchPhase: PreMatchPhase = 'none';
  private pendingStartsAt: string | null = null;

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
          if (this.preMatchPhase !== 'celebrating') {
            this.preMatchPhase = 'celebrating';
            this.matches.announceDelay(this.matchId, 'celebration', WIN_CELEBRATION_MS);
            next = WIN_CELEBRATION_MS;
          } else {
            await this.matches.startNextCycle(this.matchId);
            this.lastIntroKey = null;
            this.pendingStartsAt = new Date(Date.now() + ANNOUNCEMENT_MS + TOSS_WAIT_MS).toISOString();
            this.preMatchPhase = 'announced';
            this.matches.announceDelay(this.matchId, 'announcement', ANNOUNCEMENT_MS);
            next = ANNOUNCEMENT_MS;
          }
        } else if (this.preMatchPhase === 'announced') {
          const teams = this.matches.teamNamesOf(this.matchId);
          const winner = this.rng() < 0.5 ? teams.A : teams.B;
          const decision: 'bat' | 'field' = this.rng() < 0.5 ? 'bat' : 'field';
          const startsAt = this.pendingStartsAt ?? new Date(Date.now() + TOSS_WAIT_MS).toISOString();
          this.matches.announceToss(this.matchId, {
            cycle: teams.cycle,
            winner,
            decision,
            announcement: `Match ${teams.cycle}: ${teams.A} vs ${teams.B}. Captains are out in the middle for the toss.`,
            summary: `${winner} won the toss and elected to ${decision} first.`,
            startsAt,
          });
          this.preMatchPhase = 'tossed';
          this.matches.announceDelay(this.matchId, 'toss', TOSS_WAIT_MS);
          next = TOSS_WAIT_MS;
        } else {
          if (this.preMatchPhase === 'tossed' || this.preMatchPhase === 'celebrating') {
            this.preMatchPhase = 'ready';
            this.pendingStartsAt = null;
          }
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
            } else if (
              ball.wicket &&
              (ball.wicket.type === 'lbw' || ball.wicket.type === 'caught' || ball.wicket.type === 'runout') &&
              this.rng() < 0.35
            ) {
              this.matches.announceDelay(this.matchId, 'drs', DRS_PAUSE_MS);
              next = DRS_PAUSE_MS;
            } else if (
              !ball.wicket &&
              ball.isLegal &&
              ball.runsBat === 0 &&
              !ball.extras &&
              this.rng() < 0.08
            ) {
              // Fielding side reviews a tight dot-ball pad appeal — 3rd umpire stays with NOT OUT (matches scorecard!).
              this.matches.announceDelay(this.matchId, 'drs', DRS_PAUSE_MS);
              next = DRS_PAUSE_MS;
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
