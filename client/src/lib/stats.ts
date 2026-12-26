import type { Ball } from '@/types/api';
import type { InningsCard } from './scorecard';

export function teamShort(name: string): string {
  const n = name.trim();
  const known: Record<string, string> = {
    'India': 'IND',
    'Sri Lanka': 'SL',
    'Royal Challengers Bengaluru': 'RCB',
    'Kolkata Knight Riders': 'KKR',
    'Mumbai Indians': 'MI',
    'Chennai Super Kings': 'CSK',
    'Sunrisers Hyderabad': 'SRH',
    'Rajasthan Royals': 'RR',
    'Gujarat Titans': 'GT',
    'Punjab Kings': 'PBKS',
    'Delhi Capitals': 'DC',
    'Lucknow Super Giants': 'LSG',
    'Bengaluru Blasters': 'RCB',
    'Kolkata Comets': 'KKR',
    'Mumbai Mavericks': 'MI',
    'Chennai Chargers': 'CSK',
  };
  if (known[n]) return known[n];
  const words = n.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return words[0].slice(0, 3).toUpperCase();
  return n.slice(0, 3).toUpperCase();
}

export function teamColor(name: string): string {
  const short = teamShort(name);
  const map: Record<string, string> = {
    IND: '#1d4ed8',
    SL: '#0f3a7d',
    BLR: '#b91c1c',
    KOL: '#4c1d95',
    MUM: '#1e40af',
    CHE: '#ca8a04',
  };
  return map[short] ?? '#009270';
}

export interface PlayerOfMatch {
  name: string;
  team: string;
  summary: string;
  points: number;
}

export function computePlayerOfMatch(
  cards: InningsCard[],
  names: { A: string; B: string },
): PlayerOfMatch | null {
  const map = new Map<
    number,
    { name: string; team: string; runs: number; balls: number; wickets: number; conceded: number; points: number }
  >();

  for (const card of cards) {
    const batTeam = names[card.battingTeam];
    const bowlTeam = names[card.battingTeam === 'A' ? 'B' : 'A'];
    for (const b of card.batting) {
      const prev = map.get(b.playerId) ?? {
        name: b.name, team: batTeam, runs: 0, balls: 0, wickets: 0, conceded: 0, points: 0,
      };
      prev.runs += b.runs;
      prev.balls += b.balls;
      prev.points += b.runs + b.fours + b.sixes * 2;
      map.set(b.playerId, prev);
    }
    for (const bw of card.bowling) {
      const prev = map.get(bw.playerId) ?? {
        name: bw.name, team: bowlTeam, runs: 0, balls: 0, wickets: 0, conceded: 0, points: 0,
      };
      prev.wickets += bw.wickets;
      prev.conceded += bw.runs;
      prev.points += bw.wickets * 25;
      map.set(bw.playerId, prev);
    }
  }

  let best: PlayerOfMatch | null = null;
  let bestPts = -1;
  for (const p of map.values()) {
    if (p.points > bestPts) {
      bestPts = p.points;
      const parts: string[] = [];
      if (p.runs > 0) parts.push(`${p.runs}(${p.balls})`);
      if (p.wickets > 0) parts.push(`${p.wickets}-${p.conceded}`);
      best = { name: p.name, team: p.team, summary: parts.join(' & ') || '0', points: p.points };
    }
  }
  return best;
}

export interface OverPoint {
  over: number;
  runs: number;
  cumulative: number;
  wickets: number;
  runRate: number;
}

export function buildOverSeries(balls: Ball[]): Record<1 | 2, OverPoint[]> {
  const result: Record<1 | 2, OverPoint[]> = { 1: [], 2: [] };
  const buckets = new Map<string, { innings: 1 | 2; over: number; runs: number; wickets: number }>();

  for (const b of balls) {
    const key = `${b.innings}:${b.over}`;
    const cur = buckets.get(key) ?? { innings: b.innings, over: b.over, runs: 0, wickets: 0 };
    cur.runs += b.runsBat + (b.extras?.runs ?? 0);
    cur.wickets += b.wicket ? 1 : 0;
    buckets.set(key, cur);
  }

  for (const inn of [1, 2] as const) {
    const overs = [...buckets.values()]
      .filter((x) => x.innings === inn)
      .sort((a, b) => a.over - b.over);
    let cumulative = 0;
    for (const o of overs) {
      cumulative += o.runs;
      result[inn].push({
        over: o.over,
        runs: o.runs,
        cumulative,
        wickets: o.wickets,
        runRate: o.over > 0 ? Math.round((cumulative / o.over) * 100) / 100 : 0,
      });
    }
  }
  return result;
}

export function requiredRunRate(target: number, runs: number, ballsLeft: number): number | null {
  if (ballsLeft <= 0) return null;
  const need = Math.max(0, target - runs);
  return Math.round((need / (ballsLeft / 6)) * 100) / 100;
}

export function projectedScore(runRate: number, oversPerInnings: number): number {
  return Math.round(runRate * oversPerInnings);
}
