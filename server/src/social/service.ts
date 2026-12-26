import type { Db } from '../db/pool.js';
import type { Bus } from '../lib/bus.js';
import { HttpError, conflict } from '../lib/http.js';
import type { MatchService } from '../match/service.js';
import type { BallMessage } from '../match/messages.js';
import { getTournamentSnapshot } from '../match/tournament.js';
import { GeminiAssistant } from './gemini.js';
import { askIntent, bucketFor, moderate, type Bucket, type ChatMessage } from './rules.js';

const RATE_MAX = 5;
const LEADERBOARD_SIZE = 50;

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
    };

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

  /** Stored per-ball commentary, in delivery order, optionally scoped to one over or the latest over. */
  async commentarySince(
    matchId: string,
    since: number,
    cycle?: number,
    opts?: { innings?: number; over?: number; latestOver?: boolean },
  ) {
    if (opts?.over !== undefined) {
      const r = await this.db.query<{ seq: string | number; text: string }>(
        `SELECT c.seq, c.text
         FROM commentary c
         JOIN balls b ON b.match_id = c.match_id AND b.seq = c.seq
         WHERE c.match_id = $1 AND c.seq > $2 AND ($3::int IS NULL OR b.cycle = $3)
           AND ($4::int IS NULL OR b.innings = $4) AND b.over = $5
         ORDER BY c.seq ASC LIMIT 50`,
        [matchId, since, cycle ?? null, opts.innings ?? null, opts.over],
      );
      return { commentary: r.rows.map((row) => ({ seq: Number(row.seq), text: row.text })) };
    }
    if (opts?.latestOver) {
      const r = await this.db.query<{ seq: string | number; text: string }>(
        `WITH latest AS (
           SELECT cycle, innings, over
           FROM balls
           WHERE match_id = $1 AND ($3::int IS NULL OR cycle = $3)
           ORDER BY seq DESC
           LIMIT 1
         )
         SELECT c.seq, c.text
         FROM commentary c
         JOIN balls b ON b.match_id = c.match_id AND b.seq = c.seq
         JOIN latest l ON b.cycle = l.cycle AND b.innings = l.innings AND b.over = l.over
         WHERE c.match_id = $1 AND c.seq > $2
         ORDER BY c.seq ASC LIMIT 50`,
        [matchId, since, cycle ?? null],
      );
      return { commentary: r.rows.map((row) => ({ seq: Number(row.seq), text: row.text })) };
    }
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

  /** Answers website questions for the floating assistant using all live, past, standings, leaderboard, venue, and poll data. */
  async siteAsk(question: string, matchId?: string): Promise<{ answer: string; source: string; card?: AssistantCard }> {
    const q = question.toLowerCase();
    const live = matchId ? this.matchFacts(matchId) : null;
    const [past, standings, lb, votes, nextFixture] = await Promise.all([
      this.recentMatchesData(),
      this.standingsData(),
      matchId ? this.leaderboard(matchId, 'match').then((r) => r.leaderboard).catch(() => []) : Promise.resolve([]),
      matchId ? this.teamVotes(matchId).catch(() => null) : Promise.resolve(null),
      this.nextUpcomingFixture(),
    ]);
    const performers = matchId ? this.topPerformersText(matchId) : null;
    const facts = [
      live ? `Live match: ${live}` : null,
      performers ? `Top performers: ${performers}` : null,
      nextFixture ? `Next upcoming match: ${nextFixture}` : null,
      past.text ? `Recent completed matches (latest first): ${past.text}` : null,
      standings.text ? `Tournament standings: ${standings.text}` : null,
      lb.length > 0
        ? `Prediction leaderboard: ${lb.slice(0, 5).map((e) => `${e.rank}. ${e.name} — ${e.points} pts (${e.exact} exact | ${e.scored} scored)`).join('\n')}`
        : null,
      votes && matchId
        ? (() => {
            const detail = this.matches.detail(matchId);
            return `Fan poll votes: Match Winner Poll (${votes.outcome.total} votes): ${detail.teamA} ${votes.outcome.A} (${votes.outcome.percentA}%) | ${detail.teamB} ${votes.outcome.B} (${votes.outcome.percentB}%)\nFan Favorite Poll (${votes.favorite.total} votes): ${detail.teamA} ${votes.favorite.A} (${votes.favorite.percentA}%) | ${detail.teamB} ${votes.favorite.B} (${votes.favorite.percentB}%)`;
          })()
        : null,
      'Venue: Krikbuzz Arena, Bengaluru, India (Capacity: 45,000 | Ends: Mahanadi River End, Pavilion End). Series: Krikbuzz Live Championship 2026.',
    ]
      .filter(Boolean)
      .join('\n\n');

    // Match questions naming specific teams (e.g., "match between Kolkata Knight Riders and Rajasthan Royals").
    const TEAM_ALIASES: Array<[string, string[]]> = [
      ['Kolkata Knight Riders', ['kkr', 'kolkata', 'knight riders']],
      ['Rajasthan Royals', ['rr', 'rajasthan', 'royals']],
      ['Royal Challengers Bengaluru', ['rcb', 'bengaluru', 'bangalore', 'royal challengers']],
      ['Mumbai Indians', ['mi', 'mumbai', 'indians']],
      ['Chennai Super Kings', ['csk', 'chennai', 'super kings']],
      ['Sunrisers Hyderabad', ['srh', 'hyderabad', 'sunrisers']],
      ['Gujarat Titans', ['gt', 'gujarat', 'titans']],
      ['Punjab Kings', ['pbks', 'punjab', 'kings']],
      ['Delhi Capitals', ['dc', 'delhi', 'capitals']],
      ['Lucknow Super Giants', ['lsg', 'lucknow', 'super giants']],
    ];
    const mentionedTeams = TEAM_ALIASES
      .filter(([, aliases]) => aliases.some((a) => new RegExp(`\\b${a}\\b`, 'i').test(q)))
      .map(([name]) => name);

    let card: AssistantCard | undefined;
    let forcedAnswer: string | undefined;
    if (/venue|stadium|ground|where|location|city|capacity|pitch|umpire|referee|series|schedule/.test(q)) {
      card = {
        kind: 'venue',
        stadium: 'Krikbuzz Arena',
        city: 'Bengaluru, India',
        capacity: '45,000',
        ends: 'Mahanadi River End, Pavilion End',
        series: 'Krikbuzz Live Championship 2026',
        time: '7:00 PM IST (1:30 PM GMT)',
        umpires: 'A. Padmanabhan, V. Sharma',
        thirdUmpire: 'J. Madanagopal',
        referee: 'J. Srinath',
      };
    } else if (mentionedTeams.length >= 2 || (/between|vs|versus/.test(q) && mentionedTeams.length >= 1)) {
      const matched = past.items.filter((m) =>
        mentionedTeams.every((team) => m.teamA === team || m.teamB === team),
      );
      if (matched.length > 0) {
        card = { kind: 'past', items: matched };
        forcedAnswer =
          matched.length === 1
            ? `Here is the completed match between ${matched[0].teamA} and ${matched[0].teamB}:`
            : `Found ${matched.length} completed matches:`;
      } else {
        const allMatched = await this.findCompletedMatchesByTeams(mentionedTeams);
        if (allMatched.length > 0) {
          card = { kind: 'past', items: allMatched };
          forcedAnswer = `Here is the completed match between ${allMatched[0].teamA} and ${allMatched[0].teamB}:`;
        }
      }
    } else if (/past|previous|recent|last\s+\d+|last\s+five|history|review|completed|all\s+match/.test(q) && past.items.length > 0) {
      card = { kind: 'past', items: past.items };
    } else if (/leaderboard|top\s+fan|rank|highest\s+point|who\s+is\s+leading/.test(q) && lb.length > 0) {
      card = {
        kind: 'leaderboard',
        items: lb.slice(0, 5).map((e) => ({ rank: e.rank, name: e.name, points: e.points, exact: e.exact, scored: e.scored })),
      };
    } else if (/poll|vote|favorite|favourite|who\s+will\s+win/.test(q) && votes && matchId) {
      const detail = this.matches.detail(matchId);
      card = {
        kind: 'poll',
        teamA: detail.teamA,
        teamB: detail.teamB,
        outcome: { A: votes.outcome.A, B: votes.outcome.B, total: votes.outcome.total, percentA: votes.outcome.percentA, percentB: votes.outcome.percentB },
        favorite: { A: votes.favorite.A, B: votes.favorite.B, total: votes.favorite.total, percentA: votes.favorite.percentA, percentB: votes.favorite.percentB },
      };
    } else if (/standing|points?\s+table|group\s+[ab]|nrr|table|qualified|tournament/.test(q) && (standings.groupA.length > 0 || standings.groupB.length > 0)) {
      card = { kind: 'standings', groupA: standings.groupA, groupB: standings.groupB };
    } else if (matchId && /match|score|winning|playing|current|today|target|ov(er)?s|batter|bowler|team/.test(q)) {
      try {
        const d = this.matches.detail(matchId);
        card = {
          kind: 'live',
          teamA: d.teamA,
          teamB: d.teamB,
          battingTeam: d.score.battingTeam,
          runs: d.score.runs,
          wickets: d.score.wickets,
          overs: d.score.overs,
          target: d.score.target ?? null,
          result: d.result?.text ?? null,
          venue: 'Krikbuzz Arena, Bengaluru',
          innings: (d.scorecard ?? []).map((c: { battingTeam: string; runs: number; wickets: number; overs: string }) => ({
            battingTeam: c.battingTeam,
            runs: c.runs,
            wickets: c.wickets,
            overs: c.overs,
          })),
        };
      } catch {
        // ignore if match unavailable
      }
    }

    if (forcedAnswer) {
      return { answer: forcedAnswer, source: 'local', ...(card ? { card } : {}) };
    }
    const reply = await this.ai.siteAnswer(question, facts || null);
    return { ...reply, ...(card ? { card } : {}) };
  }

  /** Top batter and top bowler from both innings of the live match. */
  private topPerformersText(matchId: string): string | null {
    try {
      const cards = this.matches.detail(matchId).scorecard ?? [];
      const allBatters = cards.flatMap((c) => c.batting.map((b) => ({ ...b, team: c.battingTeam })));
      const allBowlers = cards.flatMap((c) => c.bowling);
      const topBat = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
      const topBowl = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
      const parts: string[] = [];
      if (topBat) {
        const sr = topBat.balls > 0 ? ((topBat.runs / topBat.balls) * 100).toFixed(1) : '0.0';
        parts.push(`Top Batter: ${topBat.name} (${topBat.team}) — ${topBat.runs} (${topBat.balls}) | ${topBat.fours}x4, ${topBat.sixes}x6 | SR ${sr}`);
      }
      if (topBowl) {
        parts.push(`Top Bowler: ${topBowl.name} — ${topBowl.wickets}/${topBowl.runs} (${topBowl.overs} ov)`);
      }
      return parts.length > 0 ? parts.join('\n') : null;
    } catch {
      return null;
    }
  }

  /** Next upcoming fixture in the tournament. */
  private async nextUpcomingFixture(): Promise<string | null> {
    try {
      const r = await this.db.query<{ label: string; team_a: string | null; team_b: string | null }>(
        `SELECT label, team_a, team_b FROM tournament_fixtures WHERE status = 'upcoming' AND team_a IS NOT NULL AND team_b IS NOT NULL ORDER BY id ASC LIMIT 1`,
      );
      const row = r.rows[0];
      if (!row) return null;
      return `${row.label.replace(/\s*·\s*/g, ' | ')}: ${row.team_a} vs ${row.team_b}`;
    } catch {
      return null;
    }
  }

  /** Finds completed matches featuring all specified teams (even beyond the latest 5). */
  private async findCompletedMatchesByTeams(teams: string[]): Promise<Extract<AssistantCard, { kind: 'past' }>['items']> {
    try {
      const r = await this.db.query<{
        id: number;
        label: string;
        team_a: string | null;
        team_b: string | null;
        home_runs: number | null;
        home_wickets: number | null;
        away_runs: number | null;
        away_wickets: number | null;
        result_text: string | null;
        winner: string | null;
        mvp_name: string | null;
        mvp_stat: string | null;
      }>(
        `SELECT id, label, team_a, team_b, home_runs, home_wickets, away_runs, away_wickets,
                result_text, winner, mvp_name, mvp_stat
         FROM tournament_fixtures
         WHERE status = 'completed'
         ORDER BY id DESC`,
      );
      return r.rows
        .filter((row) => teams.every((t) => row.team_a === t || row.team_b === t))
        .slice(0, 5)
        .map((row) => ({
          id: row.id,
          label: row.label.replace(/\s*·\s*/g, ' | '),
          teamA: row.team_a ?? 'TBA',
          teamB: row.team_b ?? 'TBA',
          scoreA: row.home_runs !== null ? `${row.home_runs}${row.home_wickets !== null ? `/${row.home_wickets}` : ''}` : '—',
          scoreB: row.away_runs !== null ? `${row.away_runs}${row.away_wickets !== null ? `/${row.away_wickets}` : ''}` : '—',
          winner: row.winner,
          result: row.result_text || (row.winner ? `${row.winner} won` : 'Completed'),
          mvpName: row.mvp_name,
          mvpStat: row.mvp_stat,
        }));
    } catch {
      return [];
    }
  }

  /** Up to 5 most recent completed tournament matches (text + structured cards). */
  private async recentMatchesData(): Promise<{
    text: string | null;
    items: Extract<AssistantCard, { kind: 'past' }>['items'];
  }> {
    try {
      const r = await this.db.query<{
        id: number;
        label: string;
        team_a: string | null;
        team_b: string | null;
        home_runs: number | null;
        home_wickets: number | null;
        away_runs: number | null;
        away_wickets: number | null;
        result_text: string | null;
        winner: string | null;
        mvp_name: string | null;
        mvp_stat: string | null;
      }>(
        `SELECT id, label, team_a, team_b, home_runs, home_wickets, away_runs, away_wickets,
                result_text, winner, mvp_name, mvp_stat
         FROM tournament_fixtures
         WHERE status = 'completed'
         ORDER BY id DESC
         LIMIT 5`,
      );
      if (r.rows.length === 0) return { text: null, items: [] };
      const items = r.rows.map((row) => ({
        id: row.id,
        label: row.label.replace(/\s*·\s*/g, ' | '),
        teamA: row.team_a ?? 'TBA',
        teamB: row.team_b ?? 'TBA',
        scoreA: row.home_runs !== null ? `${row.home_runs}${row.home_wickets !== null ? `/${row.home_wickets}` : ''}` : '—',
        scoreB: row.away_runs !== null ? `${row.away_runs}${row.away_wickets !== null ? `/${row.away_wickets}` : ''}` : '—',
        winner: row.winner,
        result: row.result_text || (row.winner ? `${row.winner} won` : 'Completed'),
        mvpName: row.mvp_name,
        mvpStat: row.mvp_stat,
      }));
      const text = items
        .map((it, idx) => `${idx + 1}. ${it.label}\n   ${it.teamA} ${it.scoreA} vs ${it.teamB} ${it.scoreB}\n   ${it.result}${it.mvpName ? ` | MVP: ${it.mvpName}${it.mvpStat ? ` (${it.mvpStat})` : ''}` : ''}`)
        .join('\n\n');
      return { text, items };
    } catch {
      return { text: null, items: [] };
    }
  }

  /** Current Group A & Group B tournament standings (text + structured cards). */
  private async standingsData(): Promise<{
    text: string | null;
    groupA: Extract<AssistantCard, { kind: 'standings' }>['groupA'];
    groupB: Extract<AssistantCard, { kind: 'standings' }>['groupB'];
  }> {
    try {
      const t = await getTournamentSnapshot(this.db);
      const mapRow = (r: (typeof t.groupA)[number]) => ({
        short: r.team.short,
        name: r.team.name,
        played: r.played,
        won: r.won,
        lost: r.lost,
        points: r.points,
        nrr: r.nrr,
      });
      const groupA = t.groupA.map(mapRow);
      const groupB = t.groupB.map(mapRow);
      const fmtGroup = (label: string, rows: typeof groupA) =>
        `${label}: ${rows.map((r) => `${r.short} ${r.points} pts (${r.won}W-${r.lost}L, NRR ${r.nrr >= 0 ? '+' : ''}${r.nrr.toFixed(2)})`).join(' | ')}`;
      return { text: `${fmtGroup('Group A', groupA)}\n${fmtGroup('Group B', groupB)}`, groupA, groupB };
    } catch {
      return { text: null, groupA: [], groupB: [] };
    }
  }

  /** A short, true snapshot of both innings of the live match for the assistant. */
  private matchFacts(matchId: string): string | null {
    try {
      const detail = this.matches.detail(matchId);
      const score = detail.score;
      const result = detail.result?.text;
      const innParts = (detail.scorecard ?? []).map(
        (c: { battingTeam: string; runs: number; wickets: number; overs: string }) =>
          `${c.battingTeam} ${c.runs}/${c.wickets} (${c.overs} ov)`,
      );
      if (innParts.length > 0) {
        const suffix = result
          ? ` Result: ${result}.`
          : score.target
            ? ` ${score.battingTeam} chasing ${score.target}.`
            : '';
        return `${detail.teamA} vs ${detail.teamB}. ${innParts.join(' | ')}.${suffix}`;
      }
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
