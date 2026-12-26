export type GroupId = 'A' | 'B';

export interface TournamentTeam {
  id: string;
  name: string;
  short: string;
  group: GroupId;
  color: string;
}

export interface TournamentMatch {
  id: string;
  stage: 'group' | 'semi' | 'third' | 'final';
  group?: GroupId;
  label: string;
  homeId: string | null;
  awayId: string | null;
  homeRuns: number | null;
  homeOvers: number | null;
  awayRuns: number | null;
  awayOvers: number | null;
  winnerId: string | null;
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

export interface TournamentState {
  teams: TournamentTeam[];
  matches: TournamentMatch[];
  championId: string | null;
  runnerUpId: string | null;
  thirdPlaceId: string | null;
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

function groupFixtures(group: GroupId, ids: string[], prefix: string): TournamentMatch[] {
  const pairs: [number, number][] = [
    [0, 1],
    [2, 3],
    [0, 2],
    [1, 3],
    [0, 3],
    [1, 2],
  ];
  return pairs.map(([i, j], idx) => ({
    id: `${prefix}-${idx + 1}`,
    stage: 'group',
    group,
    label: `Group ${group} · M${idx + 1}`,
    homeId: ids[i],
    awayId: ids[j],
    homeRuns: null,
    homeOvers: null,
    awayRuns: null,
    awayOvers: null,
    winnerId: null,
  }));
}

export function createInitialTournament(): TournamentState {
  const groupA = TOURNAMENT_TEAMS.filter((t) => t.group === 'A').map((t) => t.id);
  const groupB = TOURNAMENT_TEAMS.filter((t) => t.group === 'B').map((t) => t.id);
  return {
    teams: TOURNAMENT_TEAMS,
    matches: [
      ...groupFixtures('A', groupA, 'ga'),
      ...groupFixtures('B', groupB, 'gb'),
      { id: 'sf-1', stage: 'semi', label: 'Semi-Final 1 (A1 vs B2)', homeId: null, awayId: null, homeRuns: null, homeOvers: null, awayRuns: null, awayOvers: null, winnerId: null },
      { id: 'sf-2', stage: 'semi', label: 'Semi-Final 2 (B1 vs A2)', homeId: null, awayId: null, homeRuns: null, homeOvers: null, awayRuns: null, awayOvers: null, winnerId: null },
      { id: 'third', stage: 'third', label: 'Third Place Play-off', homeId: null, awayId: null, homeRuns: null, homeOvers: null, awayRuns: null, awayOvers: null, winnerId: null },
      { id: 'final', stage: 'final', label: 'Grand Final', homeId: null, awayId: null, homeRuns: null, homeOvers: null, awayRuns: null, awayOvers: null, winnerId: null },
    ],
    championId: null,
    runnerUpId: null,
    thirdPlaceId: null,
  };
}

/** Exact Net Run Rate formula: (Total Runs Scored / Total Overs Faced) - (Total Runs Conceded / Total Overs Bowled). */
export function computeGroupStandings(state: TournamentState, group: GroupId): GroupStanding[] {
  const map = new Map<string, GroupStanding>();
  for (const team of state.teams) {
    if (team.group !== group) continue;
    map.set(team.id, {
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

  for (const m of state.matches) {
    if (m.stage !== 'group' || m.group !== group || !m.winnerId || !m.homeId || !m.awayId) continue;
    const h = map.get(m.homeId);
    const a = map.get(m.awayId);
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

    if (m.winnerId === m.homeId) {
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
  const groupDone = state.matches.filter((m) => m.stage === 'group' && m.group === group).every((m) => m.winnerId !== null);
  if (groupDone) {
    rows.forEach((r, idx) => {
      r.qualified = idx < 2;
    });
  }
  return rows;
}

function simulateScore(): { homeRuns: number; homeOvers: number; awayRuns: number; awayOvers: number; homeWon: boolean } {
  const homeRuns = 148 + Math.floor(Math.random() * 68);
  const homeOvers = 20;
  const homeWon = Math.random() < 0.5;
  if (homeWon) {
    const awayRuns = Math.max(110, homeRuns - (4 + Math.floor(Math.random() * 32)));
    const awayOvers = Math.random() < 0.35 ? Number((17 + Math.random() * 2.5).toFixed(1)) : 20;
    return { homeRuns, homeOvers, awayRuns, awayOvers, homeWon: true };
  }
  const awayRuns = homeRuns + 1 + Math.floor(Math.random() * 6);
  const awayOvers = Number((16.2 + Math.random() * 3.6).toFixed(1));
  return { homeRuns, homeOvers, awayRuns, awayOvers: Math.min(20, awayOvers), homeWon: false };
}

function advanceKnockouts(next: TournamentState): TournamentState {
  const aRows = computeGroupStandings(next, 'A');
  const bRows = computeGroupStandings(next, 'B');
  const groupsDone = next.matches.filter((m) => m.stage === 'group').every((m) => m.winnerId !== null);
  const matches = next.matches.map((m) => ({ ...m }));

  if (groupsDone) {
    const sf1 = matches.find((m) => m.id === 'sf-1')!;
    const sf2 = matches.find((m) => m.id === 'sf-2')!;
    if (!sf1.homeId) {
      sf1.homeId = aRows[0]?.team.id ?? null;
      sf1.awayId = bRows[1]?.team.id ?? null;
    }
    if (!sf2.homeId) {
      sf2.homeId = bRows[0]?.team.id ?? null;
      sf2.awayId = aRows[1]?.team.id ?? null;
    }
  }

  const sf1 = matches.find((m) => m.id === 'sf-1')!;
  const sf2 = matches.find((m) => m.id === 'sf-2')!;
  const third = matches.find((m) => m.id === 'third')!;
  const final = matches.find((m) => m.id === 'final')!;

  if (sf1.winnerId && sf2.winnerId) {
    const sf1Loser = sf1.winnerId === sf1.homeId ? sf1.awayId : sf1.homeId;
    const sf2Loser = sf2.winnerId === sf2.homeId ? sf2.awayId : sf2.homeId;
    if (!final.homeId) {
      final.homeId = sf1.winnerId;
      final.awayId = sf2.winnerId;
    }
    if (!third.homeId) {
      third.homeId = sf1Loser;
      third.awayId = sf2Loser;
    }
  }

  const championId = final.winnerId;
  const runnerUpId = final.winnerId ? (final.winnerId === final.homeId ? final.awayId : final.homeId) : null;
  const thirdPlaceId = third.winnerId;
  return { ...next, matches, championId, runnerUpId, thirdPlaceId };
}

export function playNextTournamentMatch(state: TournamentState): TournamentState {
  const idx = state.matches.findIndex((m) => m.winnerId === null && m.homeId !== null && m.awayId !== null);
  if (idx === -1) return state;
  const m = state.matches[idx];
  const sim = simulateScore();
  const updated = state.matches.map((row, i) =>
    i !== idx
      ? row
      : {
          ...row,
          homeRuns: sim.homeRuns,
          homeOvers: sim.homeOvers,
          awayRuns: sim.awayRuns,
          awayOvers: sim.awayOvers,
          winnerId: sim.homeWon ? row.homeId : row.awayId,
        },
  );
  return advanceKnockouts({ ...state, matches: updated });
}

export function simulateFullTournament(state: TournamentState): TournamentState {
  let curr = state;
  for (let i = 0; i < 20; i += 1) {
    const next = playNextTournamentMatch(curr);
    if (next === curr) break;
    curr = next;
  }
  return curr;
}
