import {
  applyDelivery, bowlerFor, newMatch, nextPosition, oversText, replayCycle, runRate,
  type BallRecord, type Delivery, type MatchState, type Player, type Squads, type Team,
} from '../cricket/engine.js';
import { buildScorecard } from '../cricket/scorecard.js';
import type { Bus, DelayReason, TossEvent } from '../lib/bus.js';
import { notFound } from '../lib/http.js';
import { withTransaction, type Db } from '../db/pool.js';
import { rowToRecord, toBallMessage, type BallMessage, type BallRow, type OverIntroMessage } from './messages.js';
import { completeAndAdvanceFixture } from './tournament.js';

const RING_SIZE = 2000; // recent balls kept in memory for fast reconnect replay

type StoredBall = BallRecord & { seq: number; createdAt: Date };
export type MatchStatus = 'scheduled' | 'live' | 'paused' | 'completed';

/** The database moved on without this instance (another one wrote). Call sync() to catch up. */
export class StaleStateError extends Error {
  constructor(matchId: string) {
    super(`Match ${matchId} changed in the database`);
  }
}

interface LiveMatch {
  id: string;
  teamNames: { A: string; B: string };
  oversPerInnings: number;
  status: MatchStatus;
  lastSeq: number;
  players: Map<number, Player>;
  squads: Squads;
  state: MatchState;
  cycleBalls: StoredBall[]; // every ball of the current cycle
  recent: BallMessage[]; // ring buffer of the latest messages, ascending seq
  delay: { reason: DelayReason; endsAt: string } | null; // break now running, for fans who join late
  toss: TossEvent | null; // current cycle toss & pre-match announcement
}

export class MatchService {
  private matches = new Map<string, LiveMatch>();
  private writeChain = Promise.resolve(); // serialises ball writes

  constructor(
    private db: Db,
    private bus: Bus,
    private keepCycles: number,
  ) {}

  /** Loads a match from the database and rebuilds its live state from the current cycle's balls. */
  async load(matchId: string): Promise<void> {
    const m = await this.db.query<{
      id: string; team_a: string; team_b: string; overs_per_innings: number;
      status: MatchStatus; current_cycle: number; last_seq: string; sim_paused: boolean;
    }>('SELECT * FROM matches WHERE id = $1', [matchId]);
    if (!m.rows[0]) throw new Error(`Match ${matchId} not found`);
    const row = m.rows[0];

    const pr = await this.db.query<{ id: number; team: Team; name: string; batting_order: number; bowling_style: string | null; batting_hand: 'right' | 'left' }>(
      'SELECT id, team, name, batting_order, bowling_style, batting_hand FROM players WHERE match_id = $1 ORDER BY team, batting_order',
      [matchId],
    );
    const players = new Map<number, Player>(
      pr.rows.map((p) => [p.id, { id: p.id, team: p.team, name: p.name, battingOrder: p.batting_order, bowlingStyle: p.bowling_style, battingHand: p.batting_hand }]),
    );
    const squads: Squads = {
      A: pr.rows.filter((p) => p.team === 'A').map((p) => players.get(p.id)!),
      B: pr.rows.filter((p) => p.team === 'B').map((p) => players.get(p.id)!),
    };

    // Bounded by last_seq so a ball another instance writes meanwhile is left for sync().
    const br = await this.db.query<BallRow>(
      'SELECT * FROM balls WHERE match_id = $1 AND cycle = $2 AND seq <= $3 ORDER BY seq',
      [matchId, row.current_cycle, row.last_seq],
    );
    const cycleBalls = br.rows.map(rowToRecord);
    const state = replayCycle(row.current_cycle, row.overs_per_innings, squads, cycleBalls);

    const teamNames = { A: row.team_a, B: row.team_b };
    const recentRows = await this.db.query<BallRow>(
      'SELECT * FROM (SELECT * FROM balls WHERE match_id = $1 AND seq <= $3 ORDER BY seq DESC LIMIT $2) t ORDER BY seq',
      [matchId, RING_SIZE, row.last_seq],
    );
    const recent = recentRows.rows.map((r) => {
      const rec = rowToRecord(r);
      return toBallMessage(matchId, rec.seq, rec.createdAt, rec, players, teamNames);
    });

    this.matches.set(matchId, {
      id: matchId,
      teamNames,
      oversPerInnings: row.overs_per_innings,
      status: row.sim_paused ? 'paused' : row.status === 'paused' ? 'live' : row.status,
      lastSeq: Number(row.last_seq),
      players,
      squads,
      state,
      cycleBalls,
      recent,
      delay: null,
      toss: null,
    });
  }

  has(matchId: string): boolean {
    return this.matches.has(matchId);
  }

  private get(matchId: string): LiveMatch {
    const m = this.matches.get(matchId);
    if (!m) throw notFound(`Match ${matchId} not found`);
    return m;
  }

  ids(): string[] {
    return [...this.matches.keys()];
  }

  /**
   * Stores one delivery. seq comes from bumping matches.last_seq in the same
   * transaction, so it is strictly increasing with no gaps or repeats.
   */
  recordDelivery(matchId: string, delivery: Delivery): Promise<BallMessage> {
    return this.serialise(() => this.write(matchId, delivery));
  }

  private serialise<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.writeChain.then(fn);
    this.writeChain = run.then(() => undefined, () => undefined);
    return run;
  }

  private async write(matchId: string, delivery: Delivery): Promise<BallMessage> {
    const live = this.get(matchId);
    const { record, state } = applyDelivery(live.state, delivery);
    const { seq, createdAt } = await withTransaction(this.db, async (c) => {
      const u = await c.query<{ last_seq: string }>(
        // Only succeeds if nothing changed since this instance last looked, so two
        // instances can never both extend the same innings.
        `UPDATE matches SET last_seq = last_seq + 1
         WHERE id = $1 AND last_seq = $2 AND current_cycle = $3 AND NOT sim_paused RETURNING last_seq`,
        [matchId, live.lastSeq, live.state.cycle],
      );
      if (!u.rows[0]) throw new StaleStateError(matchId);
      const seq = Number(u.rows[0].last_seq);
      const r = record;
      const ins = await c.query<{ created_at: Date }>(
        `INSERT INTO balls (match_id, seq, cycle, innings, over, ball_in_over, batter_id, non_striker_id, bowler_id,
           runs_bat, extras_type, extras_runs, is_legal, wicket_type, dismissed_id, total_runs, total_wickets, legal_balls, target, free_hit)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) RETURNING created_at`,
        [matchId, seq, r.cycle, r.innings, r.over, r.ballInOver, r.batterId, r.nonStrikerId, r.bowlerId,
          r.runsBat, r.extrasType, r.extrasRuns, r.isLegal, r.wicketType, r.dismissedId,
          r.totalRuns, r.totalWickets, r.legalBalls, r.target, r.freeHit],
      );
      return { seq, createdAt: ins.rows[0].created_at };
    });

    // Only after the commit does the ball become visible to anyone.
    live.state = state;
    live.lastSeq = seq;
    live.cycleBalls.push({ ...record, seq, createdAt });
    live.delay = null; // play is back
    const msg = toBallMessage(matchId, seq, createdAt, record, live.players, live.teamNames);
    this.publish(live, msg);
    if (msg.wicket && !state.done && state.current.innings === record.innings) {
      const currentIds = [state.current.strikerId, state.current.nonStrikerId];
      const incomingId = currentIds.find((id) => id !== record.batterId && id !== record.nonStrikerId);
      const incoming = incomingId === undefined ? undefined : live.players.get(incomingId);
      if (incoming) {
        this.bus.emit('batterIntro', {
          type: 'batterIntro', matchId, cycle: record.cycle, innings: record.innings,
          over: Math.floor(state.current.legalBalls / 6) + 1,
          ballInOver: (state.current.legalBalls % 6) + 1,
          afterSeq: seq,
          batter: { id: incoming.id, name: incoming.name, battingHand: incoming.battingHand ?? 'right' },
        });
      }
    }
    return msg;
  }

  private publish(live: LiveMatch, msg: BallMessage): void {
    live.recent.push(msg);
    if (live.recent.length > RING_SIZE) live.recent.splice(0, live.recent.length - RING_SIZE);
    this.bus.emit('ball', msg);
  }

  /** Copies in anything another instance wrote and publishes it here. Returns how many balls were new. */
  sync(matchId: string): Promise<number> {
    return this.serialise(async () => {
      const live = this.get(matchId);
      const m = await this.db.query<{ last_seq: string; current_cycle: number; sim_paused: boolean }>(
        'SELECT last_seq, current_cycle, sim_paused FROM matches WHERE id = $1',
        [matchId],
      );
      const row = m.rows[0];
      this.applyPaused(live, row.sim_paused);
      const { rows } = Number(row.last_seq) > live.lastSeq
        ? await this.db.query<BallRow>(
            'SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq',
            [matchId, live.lastSeq],
          )
        : { rows: [] as BallRow[] };
      const records = rows.map(rowToRecord);

      const before = live.state.cycle;
      const cycle = Math.max(row.current_cycle, records.at(-1)?.cycle ?? 0);
      if (cycle !== before) live.cycleBalls = [];
      live.cycleBalls.push(...records.filter((b) => b.cycle === cycle));
      if (records.length || cycle !== before) {
        live.state = replayCycle(cycle, live.oversPerInnings, live.squads, live.cycleBalls);
      }
      for (const rec of records) {
        live.lastSeq = rec.seq;
        this.publish(live, toBallMessage(matchId, rec.seq, rec.createdAt, rec, live.players, live.teamNames));
      }
      if (cycle !== before) this.bus.emit('cycle', { matchId, cycle });
      return records.length;
    });
  }

  isFinished(matchId: string): boolean {
    return this.get(matchId).state.done;
  }

  nextDeliveryIntro(matchId: string): OverIntroMessage {
    const live = this.get(matchId);
    const inn = live.state.current;
    const pos = nextPosition(inn);
    const bowler = bowlerFor(live.state, pos.over);
    const player = (id: number) => ({ id, name: live.players.get(id)?.name ?? `Player ${id}` });
    return {
      type: 'overIntro',
      matchId,
      cycle: live.state.cycle,
      innings: inn.innings,
      over: pos.over,
      ballInOver: pos.ballInOver,
      battingTeam: live.teamNames[inn.battingTeam],
      striker: player(inn.strikerId),
      nonStriker: player(inn.nonStrikerId),
      bowler: { ...player(bowler.id), bowlingStyle: bowler.bowlingStyle ?? null },
    };
  }

  announceOverIntro(matchId: string): void {
    this.bus.emit('overIntro', this.nextDeliveryIntro(matchId));
  }

  /** Tells every client that play is stopped for a scheduled or live interruption. */
  announceDelay(matchId: string, reason: DelayReason, ms: number): void {
    const endsAt = new Date(Date.now() + ms).toISOString();
    this.get(matchId).delay = { reason, endsAt };
    this.bus.emit('delay', { matchId, reason, endsAt });
  }

  /** The break in progress, so a fan who joins mid-break still sees it. */
  delay(matchId: string): { reason: DelayReason; endsAt: string } | null {
    const live = this.get(matchId);
    if (!live.delay) return null;
    if (Date.parse(live.delay.endsAt) <= Date.now()) return null;
    return live.delay;
  }

  /** Current cycle team names for pre-match announcements and toss. */
  teamNamesOf(matchId: string): { A: string; B: string; cycle: number } {
    const live = this.get(matchId);
    return { A: live.teamNames.A, B: live.teamNames.B, cycle: live.state.cycle };
  }

  /** Records and broadcasts the pre-match toss result. */
  announceToss(matchId: string, event: Omit<TossEvent, 'matchId'>): TossEvent {
    const full: TossEvent = { matchId, ...event };
    this.get(matchId).toss = full;
    this.bus.emit('toss', full);
    return full;
  }

  /** Returns the current cycle's toss info, if available. */
  toss(matchId: string): TossEvent | null {
    const live = this.get(matchId);
    if (!live.toss || live.toss.cycle !== live.state.cycle) return null;
    return live.toss;
  }

  /** What the next delivery will carry, so the simulator can pace it and know about a free hit. */
  phase(matchId: string): { innings: 1 | 2; over: number; freeHit: boolean; done: boolean } {
    const live = this.get(matchId);
    const inn = live.state.current;
    return { innings: inn.innings, over: Math.floor(inn.legalBalls / 6) + 1, freeHit: inn.freeHit, done: live.state.done };
  }

  /** Starts the next cycle of a looping match, keeping seq increasing, and prunes old cycles. */
  startNextCycle(matchId: string): Promise<number> {
    return this.serialise(() => this.nextCycle(matchId));
  }

  private async nextCycle(matchId: string): Promise<number> {
    const live = this.get(matchId);
    const finishedCards = buildScorecard(live.cycleBalls, live.players);
    const finishedResult = live.state.result;
    let nextTeams: { teamA: string; teamB: string } | null = null;
    if (matchId === 'demo' && finishedResult && finishedCards.length > 0) {
      const teamACard = finishedCards.find((c) => c.battingTeam === 'A');
      const teamBCard = finishedCards.find((c) => c.battingTeam === 'B');
      const winnerName = finishedResult.winner ? live.teamNames[finishedResult.winner] : live.teamNames.A;
      const resultText = finishedResult.winner
        ? `${winnerName} won by ${finishedResult.margin} ${finishedResult.by}`
        : 'Match tied';

      const allBatters = finishedCards.flatMap((c) => c.batting);
      const allBowlers = finishedCards.flatMap((c) => c.bowling);
      const topBat = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
      const topBowl = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];

      // Pick MVP by simple impact score: runs + 25 * wickets
      const batScore = new Map<number, { name: string; runs: number; balls: number; wickets: number; bowRuns: number }>();
      for (const b of allBatters) {
        const cur = batScore.get(b.playerId) ?? { name: b.name, runs: 0, balls: 0, wickets: 0, bowRuns: 0 };
        cur.runs += b.runs;
        cur.balls += b.balls;
        batScore.set(b.playerId, cur);
      }
      for (const bw of allBowlers) {
        const cur = batScore.get(bw.playerId) ?? { name: bw.name, runs: 0, balls: 0, wickets: 0, bowRuns: 0 };
        cur.wickets += bw.wickets;
        cur.bowRuns += bw.runs;
        batScore.set(bw.playerId, cur);
      }
      const mvp = [...batScore.values()].sort(
        (a, b) => (b.runs + b.wickets * 25) - (a.runs + a.wickets * 25) || b.runs - a.runs,
      )[0];
      const mvpStat = mvp
        ? mvp.wickets > 0 && mvp.runs > 0
          ? `${mvp.runs} (${mvp.balls}) & ${mvp.wickets}/${mvp.bowRuns}`
          : mvp.wickets > 0
            ? `${mvp.wickets}/${mvp.bowRuns}`
            : `${mvp.runs} (${mvp.balls})`
        : null;

      nextTeams = await completeAndAdvanceFixture(this.db, {
        homeRuns: teamACard?.runs ?? 0,
        homeWickets: teamACard?.wickets ?? null,
        homeOvers: Number(teamACard?.overs ?? 20),
        awayRuns: teamBCard?.runs ?? 0,
        awayWickets: teamBCard?.wickets ?? null,
        awayOvers: Number(teamBCard?.overs ?? 20),
        winner: winnerName,
        resultText,
        mvpName: mvp?.name ?? null,
        mvpStat,
        topBatterName: topBat?.name ?? null,
        topBatterStat: topBat ? `${topBat.runs} (${topBat.balls})` : null,
        topBowlerName: topBowl?.name ?? null,
        topBowlerStat: topBowl ? `${topBowl.wickets}/${topBowl.runs} (${topBowl.overs})` : null,
        cycle: live.state.cycle,
      });
    }
    const r = await this.db.query<{ current_cycle: number }>(
      nextTeams
        ? `UPDATE matches SET current_cycle = current_cycle + 1, team_a = $4, team_b = $5
           WHERE id = $1 AND current_cycle = $2 AND last_seq = $3 RETURNING current_cycle`
        : `UPDATE matches SET current_cycle = current_cycle + 1
           WHERE id = $1 AND current_cycle = $2 AND last_seq = $3 RETURNING current_cycle`,
      nextTeams ? [matchId, live.state.cycle, live.lastSeq, nextTeams.teamA, nextTeams.teamB] : [matchId, live.state.cycle, live.lastSeq],
    );
    if (!r.rows[0]) throw new StaleStateError(matchId);
    const cycle = r.rows[0].current_cycle;
    if (nextTeams) {
      live.teamNames = { A: nextTeams.teamA, B: nextTeams.teamB };
    }
    live.state = newMatch(cycle, live.oversPerInnings, live.squads);
    live.cycleBalls = [];
    live.delay = null;
    live.toss = null;
    this.bus.emit('cycle', { matchId, cycle });
    await this.prune(matchId, cycle).catch((err) => console.error('[match] prune failed:', err.message));
    return cycle;
  }

  private async prune(matchId: string, cycle: number): Promise<void> {
    const oldest = cycle - this.keepCycles + 1;
    if (oldest <= 1) return;
    await this.db.query('DELETE FROM balls WHERE match_id = $1 AND cycle < $2', [matchId, oldest]);
    await this.db.query('DELETE FROM predictions WHERE match_id = $1 AND cycle < $2', [matchId, oldest]);
    await this.db.query('DELETE FROM team_votes WHERE match_id = $1 AND cycle < $2', [matchId, oldest]);
    await this.db.query('DELETE FROM innings_summaries WHERE match_id = $1 AND cycle < $2', [matchId, oldest]);
    await this.db.query(`DELETE FROM chat_messages WHERE match_id = $1 AND created_at < now() - interval '1 day'`, [matchId]);
  }

  isPaused(matchId: string): boolean {
    return this.get(matchId).status === 'paused';
  }

  async setPaused(matchId: string, paused: boolean): Promise<void> {
    const live = this.get(matchId);
    const status = paused ? 'paused' : 'live';
    await this.db.query('UPDATE matches SET sim_paused = $2, status = $3 WHERE id = $1', [matchId, paused, status]);
    this.applyPaused(live, paused);
  }

  private applyPaused(live: LiveMatch, paused: boolean): void {
    const changed = (live.status === 'paused') !== paused;
    live.status = paused ? 'paused' : 'live';
    if (changed) this.bus.emit('status', { matchId: live.id, paused });
  }

  lastSeq(matchId: string): number {
    return this.get(matchId).lastSeq;
  }

  /** Every stored ball with seq > since, ascending. Served from memory when the ring covers it. */
  async ballsSince(matchId: string, since: number): Promise<BallMessage[]> {
    const live = this.get(matchId);
    if (since >= live.lastSeq) return [];
    const first = live.recent[0];
    if (first && since >= first.seq - 1) return live.recent.filter((b) => b.seq > since);
    const { rows } = await this.db.query<BallRow>(
      'SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq',
      [matchId, since],
    );
    return rows.map((row) => {
      const rec = rowToRecord(row);
      return toBallMessage(matchId, rec.seq, rec.createdAt, rec, live.players, live.teamNames);
    });
  }

  summary(matchId: string) {
    const live = this.get(matchId);
    const inn = live.state.current;
    const lastBall = live.cycleBalls.at(-1);
    // Between innings the state has already moved on; show the finished innings until a ball is bowled.
    const showing = lastBall && lastBall.innings !== inn.innings
      ? { innings: lastBall.innings, team: live.players.get(lastBall.batterId)?.team ?? 'A', runs: lastBall.totalRuns, wickets: lastBall.totalWickets, legalBalls: lastBall.legalBalls, target: lastBall.target }
      : { innings: inn.innings, team: inn.battingTeam, runs: inn.runs, wickets: inn.wickets, legalBalls: inn.legalBalls, target: inn.target };
    const result = live.state.result;
    return {
      id: live.id,
      teamA: live.teamNames.A,
      teamB: live.teamNames.B,
      status: live.status,
      cycle: live.state.cycle,
      oversPerInnings: live.oversPerInnings,
      lastSeq: live.lastSeq,
      score: {
        innings: showing.innings,
        battingTeam: live.teamNames[showing.team],
        runs: showing.runs,
        wickets: showing.wickets,
        overs: oversText(showing.legalBalls),
        runRate: runRate(showing.runs, showing.legalBalls),
        target: showing.target,
      },
      result: result
        ? {
            winner: result.winner ? live.teamNames[result.winner] : null,
            text: result.winner
              ? `${live.teamNames[result.winner]} won by ${result.margin} ${result.by === 'runs' ? 'run' : 'wicket'}${result.margin === 1 ? '' : 's'}`
              : 'Match tied',
          }
        : null,
    };
  }

  detail(matchId: string) {
    const live = this.get(matchId);
    const inn = live.state.current;
    const name = (id: number) => live.players.get(id)?.name ?? `Player ${id}`;
    const cards = buildScorecard(live.cycleBalls, live.players).map((c) => ({
      ...c,
      battingTeam: live.teamNames[c.battingTeam],
    }));
    return {
      ...this.summary(matchId),
      cycleStartSeq: live.cycleBalls[0]?.seq ?? live.lastSeq + 1, // first ball of the current match
      atCrease: live.state.done
        ? null
        : { striker: { id: inn.strikerId, name: name(inn.strikerId) }, nonStriker: { id: inn.nonStrikerId, name: name(inn.nonStrikerId) } },
      nextDelivery: live.state.done ? null : this.nextDeliveryIntro(matchId),
      squads: {
        [live.teamNames.A]: live.squads.A.map((p) => ({ id: p.id, name: p.name, bowlingStyle: p.bowlingStyle ?? null, battingHand: p.battingHand ?? 'right' })),
        [live.teamNames.B]: live.squads.B.map((p) => ({ id: p.id, name: p.name, bowlingStyle: p.bowlingStyle ?? null, battingHand: p.battingHand ?? 'right' })),
      },
      scorecard: cards,
    };
  }
}
