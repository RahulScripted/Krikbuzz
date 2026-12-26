import type { Db } from '../db/pool.js';
import type { Bus } from '../lib/bus.js';
import { HttpError, conflict } from '../lib/http.js';
import type { MatchService } from '../match/service.js';
import type { BallMessage } from '../match/messages.js';
import { GeminiAssistant } from './gemini.js';
import { askIntent, bucketFor, moderate, type Bucket, type ChatMessage } from './rules.js';

const RATE_MAX = 5;
const LEADERBOARD_SIZE = 50;

export const REFUSAL =
  'I can only answer from this match’s stored ball data. Ask about the score, a batter, a bowler, the last over, the target or the result.';

export interface PredictionInput {
  innings: number;
  over: number;
  bucket: Bucket;
}

export type TeamVoteKind = 'winner' | 'favorite';
export type TeamSide = 'A' | 'B';

export interface LeaderboardRow {
  rank: number;
  userId: string;
  name: string;
  points: number;
  picks: number;
  scored: number;
  exact: number;
}

/**
 * Predictions, leaderboard, chat and Ask AI. Every answer is built from rows in
 * the database: the service never makes up a number.
 */
export class SocialService {
  constructor(
    private db: Db,
    private matches: MatchService,
    private bus: Bus,
    private ai = new GeminiAssistant(),
  ) {
    bus.onLocal('ball', (ball) => void this.afterBall(ball));
  }

  private async cycleOf(matchId: string): Promise<number> {
    const r = await this.db.query<{ current_cycle: number }>('SELECT current_cycle FROM matches WHERE id = $1', [matchId]);
    if (!r.rows[0]) throw new HttpError(404, 'not_found', 'This match is not on the server.');
    return r.rows[0].current_cycle;
  }

  // ---------------------------------------------------------------- predictions

  async predict(matchId: string, userId: string, input: PredictionInput) {
    const cycle = await this.cycleOf(matchId);
    if (input.innings !== 1 && input.innings !== 2) throw conflict('bad_innings', 'Pick innings 1 or 2.');

    const started = await this.db.query(
      'SELECT 1 FROM balls WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over = $4 LIMIT 1',
      [matchId, cycle, input.innings, input.over],
    );
    if (started.rows.length) {
      throw conflict('prediction_locked', `Over ${input.over} has started. Pick the next over instead.`);
    }

    const ins = await this.db.query<{ id: string }>(
      `INSERT INTO predictions (match_id, cycle, user_id, innings, over, bucket)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (match_id, cycle, user_id, innings, over) DO NOTHING
       RETURNING id`,
      [matchId, cycle, userId, input.innings, input.over, input.bucket],
    );
    if (!ins.rows[0]) throw conflict('already_predicted', `You already picked over ${input.over}.`);

    return {
      prediction: { innings: input.innings, over: input.over, bucket: input.bucket, points: null },
      cycle,
    };
  }

  /** Scores every open pick for one over, once that over is complete. */
  async scoreOver(matchId: string, cycle: number, innings: number, over: number): Promise<void> {
    const pending = await this.db.query<{ pending: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM predictions
         WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over = $4 AND points IS NULL
       ) AS pending`,
      [matchId, cycle, innings, over],
    );
    if (!pending.rows[0]?.pending) return;

    const r = await this.db.query<{ runs: number }>(
      `SELECT COALESCE(SUM(runs_bat + extras_runs), 0)::int AS runs
       FROM balls WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over = $4`,
      [matchId, cycle, innings, over],
    );
    const actual = bucketFor(r.rows[0]?.runs ?? 0);
    const res = await this.db.query(
      `UPDATE predictions SET points = CASE
         WHEN bucket = $5 THEN 10
         WHEN bucket = '0-5' AND $5 = '6-10' THEN 3
         WHEN bucket = '6-10' AND $5 IN ('0-5', '11+') THEN 3
         WHEN bucket = '11+' AND $5 = '6-10' THEN 3
         ELSE 0 END
       WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over = $4 AND points IS NULL`,
      [matchId, cycle, innings, over, actual],
    );
    if (res.rowCount) this.bus.emit('leaderboard', { matchId, cycle, innings, over, bucket: actual });
  }

  async leaderboard(matchId: string, scope: 'match' | 'all' = 'match') {
    const cycle = await this.cycleOf(matchId);
    const params = scope === 'all' ? [matchId, LEADERBOARD_SIZE] : [matchId, cycle, LEADERBOARD_SIZE];
    const r = await this.db.query<{ userId: string; name: string; points: number; picks: number; scored: number; exact: number }>(
      `SELECT u.id AS "userId", u.name,
              COALESCE(SUM(p.points) FILTER (WHERE p.points IS NOT NULL), 0)::int AS points,
              COUNT(*)::int AS picks,
              COUNT(p.points)::int AS scored,
              COUNT(*) FILTER (WHERE p.points = 10)::int AS exact
       FROM predictions p JOIN users u ON u.id = p.user_id
       WHERE p.match_id = $1 AND NOT u.blocked ${scope === 'all' ? '' : 'AND p.cycle = $2'}
       GROUP BY u.id, u.name
       ORDER BY points DESC, exact DESC, picks DESC, u.name ASC
       LIMIT $${scope === 'all' ? 2 : 3}`,
      params,
    );
    return { cycle, scope, leaderboard: r.rows.map((row, i): LeaderboardRow => ({ rank: i + 1, ...row })) };
  }

  /** The picks of one fan for this cycle, so the client can show them. */
  async myPredictions(matchId: string, userId: string) {
    const cycle = await this.cycleOf(matchId);
    const r = await this.db.query<{ innings: number; over: number; bucket: Bucket; points: number | null }>(
      'SELECT innings, over, bucket, points FROM predictions WHERE match_id = $1 AND cycle = $2 AND user_id = $3 ORDER BY innings, over',
      [matchId, cycle, userId],
    );
    return { cycle, predictions: r.rows };
  }

  /** Two separate team polls: result picks are scored, support votes are not. */
  async teamVotes(matchId: string, userId?: string) {
    const cycle = await this.cycleOf(matchId);
    const counts = await this.db.query<{ kind: TeamVoteKind; team: TeamSide; votes: number }>(
      `SELECT kind, team, COUNT(*)::int AS votes
       FROM team_votes WHERE match_id = $1 AND cycle = $2
       GROUP BY kind, team`,
      [matchId, cycle],
    );
    const points = await this.db.query<{ points: number }>(
      `SELECT COALESCE(SUM(points), 0)::int AS points
       FROM team_votes WHERE match_id = $1 AND cycle = $2 AND kind = 'winner' AND points IS NOT NULL`,
      [matchId, cycle],
    );
    const mine = userId
      ? await this.db.query<{ kind: TeamVoteKind; team: TeamSide; points: number | null }>(
          `SELECT kind, team, points FROM team_votes WHERE match_id = $1 AND cycle = $2 AND user_id = $3`,
          [matchId, cycle, userId],
        )
      : { rows: [] as { kind: TeamVoteKind; team: TeamSide; points: number | null }[] };
    const favoriteVoters = await this.db.query<{ team: TeamSide; name: string }>(
      `SELECT tv.team, u.name
       FROM team_votes tv JOIN users u ON u.id = tv.user_id
       WHERE tv.match_id = $1 AND tv.cycle = $2 AND tv.kind = 'favorite'
       ORDER BY tv.updated_at DESC
       LIMIT 30`,
      [matchId, cycle],
    );
    const voters: Record<TeamSide, string[]> = { A: [], B: [] };
    for (const row of favoriteVoters.rows) voters[row.team].push(row.name);
    const result = this.matches.detail(matchId).result;
    const tally = (kind: TeamVoteKind) => {
      const a = counts.rows.find((row) => row.kind === kind && row.team === 'A')?.votes ?? 0;
      const b = counts.rows.find((row) => row.kind === kind && row.team === 'B')?.votes ?? 0;
      const total = a + b;
      return { A: a, B: b, total, percentA: total ? Math.round((a / total) * 100) : 0, percentB: total ? Math.round((b / total) * 100) : 0 };
    };
    return {
      cycle,
      result: result ? { winner: result.winner === this.matches.detail(matchId).teamA ? 'A' : result.winner ? 'B' : null } : null,
      outcome: tally('winner'),
      favorite: { ...tally('favorite'), voters },
      myVotes: Object.fromEntries(mine.rows.map((row) => [row.kind, { team: row.team, points: row.points }])) as Partial<Record<TeamVoteKind, { team: TeamSide; points: number | null }>>,
      winnerPoints: points.rows[0]?.points ?? 0,
    };
  }

  async voteTeam(matchId: string, userId: string, kind: TeamVoteKind, team: TeamSide) {
    const cycle = await this.cycleOf(matchId);
    if (kind === 'winner' && this.matches.detail(matchId).result) {
      throw conflict('match_finished', 'Winner picks are locked because the match has finished.');
    }
    const res = await this.db.query(
      `INSERT INTO team_votes (match_id, cycle, user_id, kind, team)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (match_id, cycle, user_id, kind) DO NOTHING`,
      [matchId, cycle, userId, kind, team],
    );
    if (res.rowCount === 0) {
      throw conflict('already_voted', 'Your vote is already locked for this match.');
    }
    return this.teamVotes(matchId, userId);
  }

  // ---------------------------------------------------------------------- chat

  async chat(matchId: string, user: { id: string; name: string }, rawText: string) {
    const text = rawText.replace(/<[^>]*>/g, '').trim();
    if (!text) {
      throw new HttpError(400, 'empty_message', 'Type a message first.');
    }
    const rate = await this.db.query<{ message_count: number; retry_after_seconds: number }>(
      `INSERT INTO chat_rate_limits (user_id, window_started, message_count)
       VALUES ($1, clock_timestamp(), 1)
       ON CONFLICT (user_id) DO UPDATE SET
         window_started = CASE
           WHEN chat_rate_limits.window_started <= clock_timestamp() - interval '10 seconds'
           THEN clock_timestamp() ELSE chat_rate_limits.window_started END,
         message_count = CASE
           WHEN chat_rate_limits.window_started <= clock_timestamp() - interval '10 seconds'
           THEN 1 ELSE chat_rate_limits.message_count + 1 END
       RETURNING message_count,
         GREATEST(1, CEIL(EXTRACT(EPOCH FROM (window_started + interval '10 seconds' - clock_timestamp()))))::int AS retry_after_seconds`,
      [user.id],
    );
    if (rate.rows[0].message_count > RATE_MAX) {
      const wait = rate.rows[0].retry_after_seconds;
      throw new HttpError(429, 'rate_limited', `You sent 5 messages in 10 seconds. Wait ${wait} s and try again.`);
    }

    const aiBlocks = await this.ai.moderationBlocks(text);
    const verdict = aiBlocks === null
      ? moderate(text)
      : aiBlocks
        ? { ok: false as const, reason: 'ai_moderation' }
        : { ok: true as const };
    if (!verdict.ok) {
      await this.db.query(
        `INSERT INTO chat_messages (match_id, user_id, text, status, reason) VALUES ($1, $2, $3, 'blocked', $4)`,
        [matchId, user.id, text, verdict.reason],
      );
      throw new HttpError(422, 'message_blocked', 'Moderation blocked this message. Please keep the chat friendly.');
    }

    const ins = await this.db.query<{ id: string; created_at: Date }>(
      `INSERT INTO chat_messages (match_id, user_id, text, status) VALUES ($1, $2, $3, 'ok') RETURNING id, created_at`,
      [matchId, user.id, text],
    );
    const message: ChatMessage = {
      type: 'chat',
      id: Number(ins.rows[0].id),
      matchId,
      user: { id: user.id, name: user.name },
      text,
      createdAt: ins.rows[0].created_at.toISOString(),
    };
    this.bus.emit('chat', message);
    return message;
  }

  async recentChat(matchId: string) {
    const r = await this.db.query<{ id: string; text: string; created_at: Date; user_id: string; name: string }>(
      `SELECT c.id, c.text, c.created_at, c.user_id, u.name
       FROM chat_messages c JOIN users u ON u.id = c.user_id
       WHERE c.match_id = $1 AND c.status = 'ok' AND NOT u.blocked
       ORDER BY c.id DESC LIMIT 50`,
      [matchId],
    );
    return {
      messages: r.rows.reverse().map((row) => ({
        type: 'chat' as const,
        id: Number(row.id),
        matchId,
        user: { id: row.user_id, name: row.name },
        text: row.text,
        createdAt: row.created_at.toISOString(),
      })),
    };
  }

  /** Stored per-ball commentary, in delivery order, for reconnecting fans. */
  async commentarySince(matchId: string, since: number, cycle?: number) {
    const r = await this.db.query<{ seq: string | number; text: string }>(
      `SELECT c.seq, c.text
       FROM commentary c
       JOIN balls b ON b.match_id = c.match_id AND b.seq = c.seq
       WHERE c.match_id = $1 AND c.seq > $2 AND ($3::int IS NULL OR b.cycle = $3)
       ORDER BY c.seq ASC LIMIT 2000`,
      [matchId, since, cycle ?? null],
    );
    return { commentary: r.rows.map((row) => ({ seq: Number(row.seq), text: row.text })) };
  }

  async inningsSummaries(matchId: string) {
    const cycle = await this.cycleOf(matchId);
    const r = await this.db.query<{ innings: number; summary: string; highlights: string[] }>(
      'SELECT innings, summary, highlights FROM innings_summaries WHERE match_id = $1 AND cycle = $2 ORDER BY innings',
      [matchId, cycle],
    );
    return { cycle, summaries: r.rows };
  }

  // ------------------------------------------------------------------- ask AI

  /** Answers website questions for the floating assistant. No match data is invented. */
  async siteAsk(question: string, matchId?: string): Promise<{ answer: string; source: string }> {
    return this.ai.siteAnswer(question, matchId ? this.matchFacts(matchId) : null);
  }

  /** A short, true snapshot of the live match for the assistant. */
  private matchFacts(matchId: string): string | null {
    try {
      const detail = this.matches.detail(matchId);
      const score = detail.score;
      const result = detail.result?.text;
      return result
        ? `${detail.teamA} vs ${detail.teamB}. Result: ${result}.`
        : `${detail.teamA} vs ${detail.teamB}. ${score.battingTeam} are ${score.runs}/${score.wickets} after ${score.overs} overs${score.target ? `, chasing ${score.target}` : ''}.`;
    } catch {
      return null;
    }
  }

  async ask(matchId: string, question: string): Promise<{ answer: string; intent: string }> {
    const grounded = this.askGrounded(matchId, question);
    if (grounded.intent === 'unknown') return grounded;
    return { ...grounded, answer: await this.ai.groundedAnswer(question, grounded.answer) };
  }

  private askGrounded(matchId: string, question: string): { answer: string; intent: string } {
    const detail = this.matches.detail(matchId);
    const cards = detail.scorecard;
    const score = detail.score;
    const intent = askIntent(question);

    // A question the data can never answer is refused at once, even before a ball is bowled.
    if (intent === 'unknown') return { intent, answer: REFUSAL };

    if (cards.length === 0) {
      return { intent, answer: 'No ball has been bowled yet, so there is nothing to report. Ask again after the first over.' };
    }

    switch (intent) {
      case 'top_scorer': {
        const lines = cards.flatMap((c) => c.batting);
        const best = lines.reduce((a, b) => (b.runs > a.runs ? b : a), lines[0]);
        if (!best) return { intent, answer: REFUSAL };
        return {
          intent,
          answer: `${best.name} is the top scorer with ${best.runs} run${best.runs === 1 ? '' : 's'} from ${best.balls} ball${best.balls === 1 ? '' : 's'}.`,
        };
      }
      case 'best_bowler': {
        const lines = cards.flatMap((c) => c.bowling).filter((l) => l.wickets > 0);
        if (!lines.length) return { intent, answer: 'No bowler has taken a wicket so far in this match.' };
        const best = lines.reduce((a, b) => (b.wickets > a.wickets ? b : a), lines[0]);
        return { intent, answer: `${best.name} has the most wickets with ${best.wickets} for ${best.runs} runs in ${best.overs} overs.` };
      }
      case 'last_over': {
        const card = cards.at(-1);
        const line = card?.overRuns.at(-1);
        if (!card || !line) return { intent, answer: REFUSAL };
        return {
          intent,
          answer: `Over ${line.over} ${line.complete ? 'cost' : 'has so far cost'} ${line.runs} run${line.runs === 1 ? '' : 's'} for ${card.battingTeam}.`,
        };
      }
      case 'run_rate':
        return { intent, answer: `${score.battingTeam} are scoring at ${score.runRate} runs an over.` };
      case 'target': {
        if (score.target === null) return { intent, answer: 'There is no target yet. The first innings is still on.' };
        const need = Math.max(0, score.target - score.runs);
        if (need === 0) return { intent, answer: `${score.battingTeam} have passed the target of ${score.target}.` };
        const [doneOvers, doneBalls] = score.overs.split('.').map(Number);
        const ballsLeft = Math.max(0, detail.oversPerInnings * 6 - (doneOvers * 6 + doneBalls));
        return {
          intent,
          answer: `${score.battingTeam} need ${need} run${need === 1 ? '' : 's'} from ${ballsLeft} ball${ballsLeft === 1 ? '' : 's'} to reach the target of ${score.target}.`,
        };
      }
      case 'at_crease': {
        if (!detail.atCrease) return { intent, answer: 'No batter is at the crease. This innings is over.' };
        return { intent, answer: `${detail.atCrease.striker.name} is on strike with ${detail.atCrease.nonStriker.name} at the other end.` };
      }
      case 'result':
        return { intent, answer: detail.result ? detail.result.text : 'The match is still in progress, so there is no result yet.' };
      case 'score':
        return {
          intent,
          answer: `${score.battingTeam} are ${score.runs}/${score.wickets} after ${score.overs} overs, a run rate of ${score.runRate}.`,
        };
      default:
        return { intent, answer: REFUSAL };
    }
  }

  // ------------------------------------------------------------------- ball hook

  private async afterBall(ball: BallMessage): Promise<void> {
    if (ball.isLegal && ball.ballInOver === 6) {
      void this.scoreOver(ball.matchId, ball.cycle, ball.innings, ball.over).catch((err) =>
        console.error('[predictions] scoring failed:', (err as Error).message),
      );
    }
    const phase = this.matches.phase(ball.matchId);
    if (phase.done) void this.scoreWinnerVotes(ball.matchId, ball.cycle);
    if (phase.done || phase.innings !== ball.innings) void this.saveInningsSummary(ball);

    const { text, source } = await this.ai.commentary(ball);
    await this.db
      .query(`INSERT INTO commentary (match_id, seq, text, source) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`, [
        ball.matchId,
        ball.seq,
        text,
        source,
      ])
      .catch(() => undefined); // commentary must never block the live feed
    this.bus.emit('commentary', { matchId: ball.matchId, seq: ball.seq, text });

  }

  private async scoreWinnerVotes(matchId: string, cycle: number): Promise<void> {
    const result = this.matches.detail(matchId).result;
    if (!result) return;
    const detail = this.matches.detail(matchId);
    const winner: TeamSide | null = result.winner === detail.teamA ? 'A' : result.winner === detail.teamB ? 'B' : null;
    await this.db.query(
      `UPDATE team_votes SET points = CASE WHEN team = $3 THEN 10 ELSE 0 END, updated_at = now()
       WHERE match_id = $1 AND cycle = $2 AND kind = 'winner' AND points IS NULL`,
      [matchId, cycle, winner],
    ).catch((error) => console.error('[predictions] team picks scoring failed:', (error as Error).message));
  }

  private async saveInningsSummary(ball: BallMessage): Promise<void> {
    try {
      const detail = this.matches.detail(ball.matchId);
      const card = detail.scorecard.find((item) => item.innings === ball.innings);
      if (!card) return;
      const generated = await this.ai.inningsSummary(card, card.battingTeam);
      const inserted = await this.db.query(
        `INSERT INTO innings_summaries (match_id, cycle, innings, summary, highlights)
         VALUES ($1, $2, $3, $4, $5::jsonb) ON CONFLICT DO NOTHING RETURNING innings`,
        [ball.matchId, ball.cycle, ball.innings, generated.summary, JSON.stringify(generated.highlights)],
      );
      if (inserted.rows.length) {
        this.bus.emit('inningsSummary', {
          matchId: ball.matchId,
          cycle: ball.cycle,
          innings: ball.innings,
          summary: generated.summary,
          highlights: generated.highlights,
        });
      }
    } catch (error) {
      console.error('[ai] innings summary failed:', error instanceof Error ? error.message : 'unknown error');
    }
  }
}
