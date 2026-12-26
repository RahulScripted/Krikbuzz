import type { Db } from '../db/pool.js';
import type { Player, Team } from '../cricket/engine.js';
import { buildScorecard } from '../cricket/scorecard.js';
import { rowToRecord, type BallRow } from './messages.js';

export type GroupId = 'A' | 'B';

export interface TournamentTeam {
  id: string;
  name: string;
  short: string;
  group: GroupId;
  color: string;
}

export interface TournamentFixture {
  id: number;
  stage: 'group' | 'semi' | 'third' | 'final';
  groupId: GroupId | null;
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
}

export interface GroupStanding {
  team: TournamentTeam;
  played: number;
  won: number;
  lost: number;
  points: number;
  runsScored: number;
  oversFaced: number;
  runsConceded: number;
  oversBowled: number;
  nrr: number;
  qualified: boolean;
}

export const TOURNAMENT_TEAMS: TournamentTeam[] = [
  { id: 'rcb', name: 'Royal Challengers Bengaluru', short: 'RCB', group: 'A', color: '#dc2626' },
  { id: 'mi', name: 'Mumbai Indians', short: 'MI', group: 'A', color: '#1d4ed8' },
  { id: 'csk', name: 'Chennai Super Kings', short: 'CSK', group: 'A', color: '#d97706' },
  { id: 'srh', name: 'Sunrisers Hyderabad', short: 'SRH', group: 'A', color: '#ea580c' },
  { id: 'kkr', name: 'Kolkata Knight Riders', short: 'KKR', group: 'B', color: '#6d28d9' },
  { id: 'rr', name: 'Rajasthan Royals', short: 'RR', group: 'B', color: '#db2777' },
  { id: 'gt', name: 'Gujarat Titans', short: 'GT', group: 'B', color: '#0f766e' },
  { id: 'pbks', name: 'Punjab Kings', short: 'PBKS', group: 'B', color: '#b91c1c' },
];

const INITIAL_FIXTURES: Array<{ id: number; stage: TournamentFixture['stage']; group_id: GroupId | null; label: string; team_a: string | null; team_b: string | null }> = [
  // Group A (6 matches)
  { id: 1, stage: 'group', group_id: 'A', label: 'Group A · Match 1', team_a: 'Royal Challengers Bengaluru', team_b: 'Mumbai Indians' },
  { id: 2, stage: 'group', group_id: 'B', label: 'Group B · Match 2', team_a: 'Kolkata Knight Riders', team_b: 'Rajasthan Royals' },
  { id: 3, stage: 'group', group_id: 'A', label: 'Group A · Match 3', team_a: 'Chennai Super Kings', team_b: 'Sunrisers Hyderabad' },
  { id: 4, stage: 'group', group_id: 'B', label: 'Group B · Match 4', team_a: 'Gujarat Titans', team_b: 'Punjab Kings' },
  { id: 5, stage: 'group', group_id: 'A', label: 'Group A · Match 5', team_a: 'Royal Challengers Bengaluru', team_b: 'Chennai Super Kings' },
  { id: 6, stage: 'group', group_id: 'B', label: 'Group B · Match 6', team_a: 'Kolkata Knight Riders', team_b: 'Gujarat Titans' },
  { id: 7, stage: 'group', group_id: 'A', label: 'Group A · Match 7', team_a: 'Mumbai Indians', team_b: 'Sunrisers Hyderabad' },
  { id: 8, stage: 'group', group_id: 'B', label: 'Group B · Match 8', team_a: 'Rajasthan Royals', team_b: 'Punjab Kings' },
  { id: 9, stage: 'group', group_id: 'A', label: 'Group A · Match 9', team_a: 'Royal Challengers Bengaluru', team_b: 'Sunrisers Hyderabad' },
  { id: 10, stage: 'group', group_id: 'B', label: 'Group B · Match 10', team_a: 'Kolkata Knight Riders', team_b: 'Punjab Kings' },
  { id: 11, stage: 'group', group_id: 'A', label: 'Group A · Match 11', team_a: 'Mumbai Indians', team_b: 'Chennai Super Kings' },
  { id: 12, stage: 'group', group_id: 'B', label: 'Group B · Match 12', team_a: 'Rajasthan Royals', team_b: 'Gujarat Titans' },
  // Knockouts
  { id: 13, stage: 'semi', group_id: null, label: 'Semi-Final 1 (A1 vs B2)', team_a: null, team_b: null },
  { id: 14, stage: 'semi', group_id: null, label: 'Semi-Final 2 (B1 vs A2)', team_a: null, team_b: null },
  { id: 15, stage: 'third', group_id: null, label: 'Third Place Play-off', team_a: null, team_b: null },
  { id: 16, stage: 'final', group_id: null, label: 'Grand Final', team_a: null, team_b: null },
];

type FixtureRow = {
  id: number;
  stage: TournamentFixture['stage'];
  group_id: GroupId | null;
  label: string;
  team_a: string | null;
  team_b: string | null;
  home_runs: number | null;
  home_wickets: number | null;
  home_overs: string | number | null;
  away_runs: number | null;
  away_wickets: number | null;
  away_overs: string | number | null;
  winner: string | null;
  result_text: string | null;
  mvp_name: string | null;
  mvp_stat: string | null;
  top_batter_name: string | null;
  top_batter_stat: string | null;
  top_bowler_name: string | null;
  top_bowler_stat: string | null;
  cycle: number | null;
  status: TournamentFixture['status'];
};

const toFixture = (r: FixtureRow): TournamentFixture => ({
  id: r.id,
  stage: r.stage,
  groupId: r.group_id,
  label: r.label,
  teamA: r.team_a,
  teamB: r.team_b,
  homeRuns: r.home_runs,
  homeWickets: r.home_wickets ?? null,
  homeOvers: r.home_overs === null ? null : Number(r.home_overs),
  awayRuns: r.away_runs,
  awayWickets: r.away_wickets ?? null,
  awayOvers: r.away_overs === null ? null : Number(r.away_overs),
  winner: r.winner,
  resultText: r.result_text ?? null,
  mvpName: r.mvp_name ?? null,
  mvpStat: r.mvp_stat ?? null,
  topBatterName: r.top_batter_name ?? null,
  topBatterStat: r.top_batter_stat ?? null,
  topBowlerName: r.top_bowler_name ?? null,
  topBowlerStat: r.top_bowler_stat ?? null,
  cycle: r.cycle ?? null,
  status: r.status,
});

export async function seedTournament(db: Db): Promise<void> {
  const existing = await db.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM tournament_fixtures');
  if (existing.rows[0].count > 0) return;

  for (const f of INITIAL_FIXTURES) {
    await db.query(
      `INSERT INTO tournament_fixtures (id, stage, group_id, label, team_a, team_b, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO NOTHING`,
      [f.id, f.stage, f.group_id, f.label, f.team_a, f.team_b, f.id === 1 ? 'live' : 'upcoming'],
    );
  }
}

export function computeGroupStandings(fixtures: TournamentFixture[], group: GroupId): GroupStanding[] {
  const map = new Map<string, GroupStanding>();
  for (const team of TOURNAMENT_TEAMS) {
    if (team.group !== group) continue;
    map.set(team.name, {
      team,
      played: 0,
      won: 0,
      lost: 0,
      points: 0,
      runsScored: 0,
      oversFaced: 0,
      runsConceded: 0,
      oversBowled: 0,
      nrr: 0,
      qualified: false,
    });
  }

  for (const m of fixtures) {
    if (m.stage !== 'group' || m.groupId !== group || m.status !== 'completed' || !m.teamA || !m.teamB || !m.winner) continue;
    const h = map.get(m.teamA);
    const a = map.get(m.teamB);
    if (!h || !a || m.homeRuns == null || m.awayRuns == null || m.homeOvers == null || m.awayOvers == null) continue;

    h.played += 1;
    a.played += 1;
    h.runsScored += m.homeRuns;
    h.oversFaced += m.homeOvers;
    h.runsConceded += m.awayRuns;
    h.oversBowled += m.awayOvers;

    a.runsScored += m.awayRuns;
    a.oversFaced += m.awayOvers;
    a.runsConceded += m.homeRuns;
    a.oversBowled += m.homeOvers;

    if (m.winner === m.teamA) {
      h.won += 1;
      h.points += 2;
      a.lost += 1;
    } else {
      a.won += 1;
      a.points += 2;
      h.lost += 1;
    }
  }

  const rows = [...map.values()].map((r) => {
    const forRate = r.oversFaced > 0 ? r.runsScored / r.oversFaced : 0;
    const againstRate = r.oversBowled > 0 ? r.runsConceded / r.oversBowled : 0;
    return { ...r, nrr: Number((forRate - againstRate).toFixed(3)) };
  });

  rows.sort((a, b) => b.points - a.points || b.won - a.won || b.nrr - a.nrr || a.team.name.localeCompare(b.team.name));
  const groupDone = fixtures.filter((m) => m.stage === 'group' && m.groupId === group).every((m) => m.status === 'completed');
  if (groupDone) {
    rows.forEach((r, idx) => {
      r.qualified = idx < 2;
    });
  }
  return rows;
}

export async function getTournamentSnapshot(db: Db) {
  await seedTournament(db);
  const { rows } = await db.query<FixtureRow>('SELECT * FROM tournament_fixtures ORDER BY id ASC');
  const fixtures = rows.map(toFixture);
  const groupA = computeGroupStandings(fixtures, 'A');
  const groupB = computeGroupStandings(fixtures, 'B');
  const activeFixture = fixtures.find((f) => f.status === 'live') ?? null;
  const third = fixtures.find((f) => f.id === 15);
  const final = fixtures.find((f) => f.id === 16);

  const champion = final?.winner ?? null;
  const runnerUp = final?.winner ? (final.winner === final.teamA ? final.teamB : final.teamA) : null;
  const thirdPlace = third?.winner ?? null;

  return {
    teams: TOURNAMENT_TEAMS,
    fixtures,
    groupA,
    groupB,
    activeFixture,
    champion,
    runnerUp,
    thirdPlace,
  };
}

/**
 * Returns full ball-by-ball details, full scorecard (InningsCard[]), and squads
 * for a completed tournament fixture (using its stored cycle in `balls`).
 */
export async function getFixtureDetails(db: Db, fixtureId: number) {
  await seedTournament(db);
  const fr = await db.query<FixtureRow>('SELECT * FROM tournament_fixtures WHERE id = $1', [fixtureId]);
  if (!fr.rows[0]) return null;
  const fixture = toFixture(fr.rows[0]);
  const cycle = fixture.cycle ?? fixture.id;

  const pr = await db.query<{
    id: number;
    team: Team;
    name: string;
    batting_order: number;
    bowling_style: string | null;
    batting_hand: 'right' | 'left';
  }>('SELECT id, team, name, batting_order, bowling_style, batting_hand FROM players WHERE match_id = $1 ORDER BY team, batting_order', ['demo']);

  const players = new Map<number, Player>(
    pr.rows.map((p) => [
      p.id,
      { id: p.id, team: p.team, name: p.name, battingOrder: p.batting_order, bowlingStyle: p.bowling_style, battingHand: p.batting_hand },
    ]),
  );
  const squads = {
    A: pr.rows.filter((p) => p.team === 'A').map((p) => ({
      id: p.id,
      name: p.name,
      bowlingStyle: p.bowling_style,
      battingHand: p.batting_hand,
    })),
    B: pr.rows.filter((p) => p.team === 'B').map((p) => ({
      id: p.id,
      name: p.name,
      bowlingStyle: p.bowling_style,
      battingHand: p.batting_hand,
    })),
  };

  const br = await db.query<BallRow>(
    'SELECT * FROM balls WHERE match_id = $1 AND cycle = $2 ORDER BY seq ASC',
    ['demo', cycle],
  );
  const cr = await db.query<{ seq: string | number; text: string }>(
    `SELECT c.seq, c.text
     FROM commentary c
     JOIN balls b ON b.match_id = c.match_id AND b.seq = c.seq
     WHERE c.match_id = $1 AND b.cycle = $2`,
    ['demo', cycle],
  );
  const commentaryBySeq = new Map<number, string>(cr.rows.map((row) => [Number(row.seq), row.text]));

  const records = br.rows.map(rowToRecord);
  const cards = buildScorecard(records, players);

  const balls = records.map((b) => ({
    seq: b.seq,
    innings: b.innings,
    over: b.over,
    ballInOver: b.ballInOver,
    runsBat: b.runsBat,
    extrasType: b.extrasType,
    extrasRuns: b.extrasRuns,
    wicket: b.wicketType,
    isLegal: b.isLegal,
    batterName: players.get(b.batterId)?.name ?? `Player ${b.batterId}`,
    bowlerName: players.get(b.bowlerId)?.name ?? `Player ${b.bowlerId}`,
    bowlerStyle: players.get(b.bowlerId)?.bowlingStyle ?? null,
    commentary: commentaryBySeq.get(b.seq) ?? '',
  }));

  return { fixture, squads, cards, balls };
}

/**
 * Records the finished `demo` match result into the active tournament fixture,
 * seeds knockout fixtures when groups finish, and returns the next fixture's teams.
 */
export async function completeAndAdvanceFixture(
  db: Db,
  result: {
    homeRuns: number;
    homeWickets?: number | null;
    homeOvers: number;
    awayRuns: number;
    awayWickets?: number | null;
    awayOvers: number;
    winner: string;
    resultText?: string | null;
    mvpName?: string | null;
    mvpStat?: string | null;
    topBatterName?: string | null;
    topBatterStat?: string | null;
    topBowlerName?: string | null;
    topBowlerStat?: string | null;
    cycle?: number | null;
  },
): Promise<{ teamA: string; teamB: string } | null> {
  await seedTournament(db);
  const { rows } = await db.query<FixtureRow>('SELECT * FROM tournament_fixtures ORDER BY id ASC');
  const fixtures = rows.map(toFixture);
  const active = fixtures.find((f) => f.status === 'live');
  if (!active) return null;

  await db.query(
    `UPDATE tournament_fixtures
     SET home_runs = $2,
         home_wickets = $3,
         home_overs = $4,
         away_runs = $5,
         away_wickets = $6,
         away_overs = $7,
         winner = $8,
         result_text = $9,
         mvp_name = $10,
         mvp_stat = $11,
         top_batter_name = $12,
         top_batter_stat = $13,
         top_bowler_name = $14,
         top_bowler_stat = $15,
         cycle = $16,
         status = 'completed'
     WHERE id = $1`,
    [
      active.id,
      result.homeRuns,
      result.homeWickets ?? null,
      result.homeOvers,
      result.awayRuns,
      result.awayWickets ?? null,
      result.awayOvers,
      result.winner,
      result.resultText ?? null,
      result.mvpName ?? null,
      result.mvpStat ?? null,
      result.topBatterName ?? null,
      result.topBatterStat ?? null,
      result.topBowlerName ?? null,
      result.topBowlerStat ?? null,
      result.cycle ?? null,
    ],
  );

  // Refresh in-memory snapshot after marking current fixture completed
  const refreshed = (await db.query<FixtureRow>('SELECT * FROM tournament_fixtures ORDER BY id ASC')).rows.map(toFixture);
  const groupsDone = refreshed.filter((f) => f.stage === 'group').every((f) => f.status === 'completed');

  if (groupsDone) {
    const sf1 = refreshed.find((f) => f.id === 13)!;
    const sf2 = refreshed.find((f) => f.id === 14)!;
    if (!sf1.teamA || !sf2.teamA) {
      const aRows = computeGroupStandings(refreshed, 'A');
      const bRows = computeGroupStandings(refreshed, 'B');
      await db.query('UPDATE tournament_fixtures SET team_a = $1, team_b = $2 WHERE id = 13', [aRows[0].team.name, bRows[1].team.name]);
      await db.query('UPDATE tournament_fixtures SET team_a = $1, team_b = $2 WHERE id = 14', [bRows[0].team.name, aRows[1].team.name]);
    }
  }

  const afterSemis = (await db.query<FixtureRow>('SELECT * FROM tournament_fixtures ORDER BY id ASC')).rows.map(toFixture);
  const sf1 = afterSemis.find((f) => f.id === 13)!;
  const sf2 = afterSemis.find((f) => f.id === 14)!;
  const third = afterSemis.find((f) => f.id === 15)!;
  const final = afterSemis.find((f) => f.id === 16)!;

  if (sf1.status === 'completed' && sf2.status === 'completed' && sf1.winner && sf2.winner && (!third.teamA || !final.teamA)) {
    const sf1Loser = sf1.winner === sf1.teamA ? sf1.teamB : sf1.teamA;
    const sf2Loser = sf2.winner === sf2.teamA ? sf2.teamB : sf2.teamA;
    await db.query('UPDATE tournament_fixtures SET team_a = $1, team_b = $2 WHERE id = 15', [sf1Loser, sf2Loser]);
    await db.query('UPDATE tournament_fixtures SET team_a = $1, team_b = $2 WHERE id = 16', [sf1.winner, sf2.winner]);
  }

  const latest = (await db.query<FixtureRow>('SELECT * FROM tournament_fixtures ORDER BY id ASC')).rows.map(toFixture);
  const next = latest.find((f) => f.status === 'upcoming' && f.teamA && f.teamB);
  if (!next) {
    // Archive finished tournament season before resetting for the next season.
    const finalMatch = latest.find((f) => f.id === 16);
    const thirdMatch = latest.find((f) => f.id === 15);
    const champion = finalMatch?.winner ?? null;
    const runnerUp =
      finalMatch && champion
        ? finalMatch.winner === finalMatch.teamA
          ? finalMatch.teamB
          : finalMatch.teamA
        : null;
    const thirdPlace = thirdMatch?.winner ?? null;
    if (champion && runnerUp) {
      const countRes = await db.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM past_tournaments');
      const seasonNumber = (countRes.rows[0]?.count ?? 0) + 1;
      const groupA = computeGroupStandings(latest, 'A');
      const groupB = computeGroupStandings(latest, 'B');
      await db.query(
        `INSERT INTO past_tournaments
           (season_number, champion, runner_up, third_place, mvp_name, mvp_stat, group_a_json, group_b_json, fixtures_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb)`,
        [
          seasonNumber,
          champion,
          runnerUp,
          thirdPlace,
          finalMatch?.mvpName ?? null,
          finalMatch?.mvpStat ?? null,
          JSON.stringify(groupA),
          JSON.stringify(groupB),
          JSON.stringify(latest),
        ],
      );
    }
    // Full tournament finished: restart next season cleanly
    await db.query('DELETE FROM tournament_fixtures');
    await seedTournament(db);
    return { teamA: INITIAL_FIXTURES[0].team_a!, teamB: INITIAL_FIXTURES[0].team_b! };
  }

  await db.query("UPDATE tournament_fixtures SET status = 'live' WHERE id = $1", [next.id]);
  return { teamA: next.teamA!, teamB: next.teamB! };
}

export interface PastTournament {
  id: number;
  seasonNumber: number;
  champion: string;
  runnerUp: string;
  thirdPlace: string | null;
  mvpName: string | null;
  mvpStat: string | null;
  groupA: GroupStanding[];
  groupB: GroupStanding[];
  fixtures: TournamentFixture[];
  completedAt: string;
}

/** Returns all archived past tournaments (newest season first). */
export async function getPastTournaments(db: Db): Promise<{ tournaments: PastTournament[] }> {
  try {
    const { rows } = await db.query<{
      id: string;
      season_number: number;
      champion: string;
      runner_up: string;
      third_place: string | null;
      mvp_name: string | null;
      mvp_stat: string | null;
      group_a_json: GroupStanding[];
      group_b_json: GroupStanding[];
      fixtures_json: TournamentFixture[];
      completed_at: Date;
    }>(
      `SELECT id, season_number, champion, runner_up, third_place, mvp_name, mvp_stat,
              group_a_json, group_b_json, fixtures_json, completed_at
       FROM past_tournaments
       ORDER BY season_number DESC
       LIMIT 50`,
    );
    return {
      tournaments: rows.map((r) => ({
        id: Number(r.id),
        seasonNumber: r.season_number,
        champion: r.champion,
        runnerUp: r.runner_up,
        thirdPlace: r.third_place,
        mvpName: r.mvp_name,
        mvpStat: r.mvp_stat,
        groupA: r.group_a_json ?? [],
        groupB: r.group_b_json ?? [],
        fixtures: r.fixtures_json ?? [],
        completedAt: r.completed_at.toISOString(),
      })),
    };
  } catch {
    return { tournaments: [] };
  }
}
