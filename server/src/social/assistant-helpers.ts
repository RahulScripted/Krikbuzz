import type { MatchService } from '../match/service.js';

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
    }
  | {
      kind: 'topScorer';
      name: string;
      team: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      strikeRate: string;
    };

export const VENUE_CARD: Extract<AssistantCard, { kind: 'venue' }> = {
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

/** Extracts canonical franchise names mentioned in a free-form user question. */
export function mentionedTeamNames(question: string): string[] {
  const q = question.toLowerCase();
  return TEAM_ALIASES
    .filter(([, aliases]) => aliases.some((a) => new RegExp(`\\b${a}\\b`, 'i').test(q)))
    .map(([name]) => name);
}

/** Grounded statistical win probability from live score, target, balls left, and wickets. */
export function winPredictionForMatch(matches: MatchService, matchId: string): string | null {
  try {
    const d = matches.detail(matchId);
    if (d.result?.text) return `Match over — ${d.result.text}.`;
    const s = d.score;
    const chasing = s.battingTeam;
    const bowling = chasing === d.teamA ? d.teamB : d.teamA;
    const [ov, b] = s.overs.split('.').map(Number);
    const ballsBowled = (ov || 0) * 6 + (b || 0);
    const totalBalls = d.oversPerInnings * 6;
    const ballsLeft = Math.max(0, totalBalls - ballsBowled);
    const wicketsLeft = Math.max(0, 10 - s.wickets);

    if (s.target) {
      const runsNeed = Math.max(0, s.target - s.runs);
      if (runsNeed === 0) return `${chasing} have already reached the target.`;
      if (ballsLeft === 0 || wicketsLeft === 0) return `${bowling} are virtually guaranteed to win.`;
      const rrr = (runsNeed / ballsLeft) * 6;
      const crr = ballsBowled > 0 ? (s.runs / ballsBowled) * 6 : 8.0;
      const rateEdge = (crr - rrr) * 6;
      const wktEdge = (wicketsLeft - 5) * 5;
      const rawProb = Math.min(95, Math.max(5, Math.round(50 + rateEdge + wktEdge)));
      const fav = rawProb >= 50 ? chasing : bowling;
      const favPct = rawProb >= 50 ? rawProb : 100 - rawProb;
      return `${fav} are favored (~${favPct}% vs ${100 - favPct}%). ${chasing} need ${runsNeed} off ${ballsLeft} balls (RRR ${rrr.toFixed(2)}, ${wicketsLeft} wkts in hand).`;
    }

    const crr = ballsBowled > 0 ? (s.runs / ballsBowled) * 6 : 8.0;
    const projected = Math.round(crr * d.oversPerInnings);
    const rawProb = Math.min(82, Math.max(18, Math.round(50 + (projected - 165) * 0.7 + (wicketsLeft - 6) * 2)));
    const fav = rawProb >= 50 ? chasing : bowling;
    const favPct = rawProb >= 50 ? rawProb : 100 - rawProb;
    return `${fav} slightly ahead (~${favPct}% vs ${100 - favPct}%). Projected 1st-innings score for ${chasing} is ~${projected} (par 165).`;
  } catch {
    return null;
  }
}

/** Top batter card (runs, balls, 4s, 6s, SR, team) for the live match. */
export function topScorerCard(matches: MatchService, matchId: string): Extract<AssistantCard, { kind: 'topScorer' }> | null {
  try {
    const cards = matches.detail(matchId).scorecard ?? [];
    const allBatters = cards.flatMap((c) => c.batting.map((b) => ({ ...b, team: c.battingTeam })));
    const topBat = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
    if (!topBat) return null;
    const sr = topBat.balls > 0 ? ((topBat.runs / topBat.balls) * 100).toFixed(1) : '0.0';
    return {
      kind: 'topScorer',
      name: topBat.name,
      team: topBat.team,
      runs: topBat.runs,
      balls: topBat.balls,
      fours: topBat.fours,
      sixes: topBat.sixes,
      strikeRate: sr,
    };
  } catch {
    return null;
  }
}

/** Top batter and top bowler across both innings of the live match. */
export function topPerformersForMatch(matches: MatchService, matchId: string): string | null {
  try {
    const cards = matches.detail(matchId).scorecard ?? [];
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
