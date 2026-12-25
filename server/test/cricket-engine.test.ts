import { describe, expect, it } from 'vitest';
import { applyDelivery, newMatch, oversText, type BallRecord, type Player, type Squads } from '../src/cricket/engine.js';
import { buildScorecard } from '../src/cricket/scorecard.js';

function makeSquads(): Squads {
  const mk = (team: 'A' | 'B', offset: number): Player[] =>
    Array.from({ length: 11 }, (_, i) => ({
      id: offset + i + 1,
      team,
      name: `${team} Player ${i + 1}`,
      battingOrder: i + 1,
    }));
  return { A: mk('A', 0), B: mk('B', 100) };
}

describe('cricket engine', () => {
  it('tracks legal balls, wides, no-balls, free hits, and strike rotation', () => {
    const squads = makeSquads();
    let state = newMatch(1, 2, squads);

    const r1 = applyDelivery(state, { runsBat: 1, extrasType: null, extrasRuns: 0, wicketType: null });
    state = r1.state;
    expect(r1.record.isLegal).toBe(true);
    expect(r1.record.legalBalls).toBe(1);
    expect(state.current.strikerId).toBe(2);

    const wide = applyDelivery(state, { runsBat: 0, extrasType: 'wide', extrasRuns: 1, wicketType: null });
    state = wide.state;
    expect(wide.record.isLegal).toBe(false);
    expect(wide.record.legalBalls).toBe(1);
    expect(wide.record.totalRuns).toBe(2);

    const nb = applyDelivery(state, { runsBat: 4, extrasType: 'noball', extrasRuns: 1, wicketType: null });
    state = nb.state;
    expect(nb.record.isLegal).toBe(false);
    expect(nb.record.totalRuns).toBe(7);
    expect(state.current.freeHit).toBe(true);

    // Bowled on a free hit does not dismiss the batter
    const fh = applyDelivery(state, { runsBat: 6, extrasType: null, extrasRuns: 0, wicketType: 'bowled' });
    state = fh.state;
    expect(fh.record.freeHit).toBe(true);
    expect(fh.record.dismissedId).toBeNull();
    expect(fh.record.isLegal).toBe(true);
    expect(state.current.freeHit).toBe(false);
    expect(oversText(fh.record.legalBalls)).toBe('0.2');
  });

  it('transitions innings, sets target, completes a chase, and reconciles scorecard', () => {
    const squads = makeSquads();
    const players = new Map<number, Player>([...squads.A, ...squads.B].map((p) => [p.id, p]));
    let state = newMatch(1, 1, squads);
    const balls: BallRecord[] = [];

    for (let i = 0; i < 6; i++) {
      const res = applyDelivery(state, { runsBat: 2, extrasType: null, extrasRuns: 0, wicketType: null });
      state = res.state;
      balls.push(res.record);
    }
    expect(state.current.innings).toBe(2);
    expect(state.current.target).toBe(13);
    expect(state.current.battingTeam).toBe('B');

    for (const runsBat of [6, 6, 1]) {
      const res = applyDelivery(state, { runsBat, extrasType: null, extrasRuns: 0, wicketType: null });
      state = res.state;
      balls.push(res.record);
    }

    expect(state.done).toBe(true);
    expect(state.result?.winner).toBe('B');
    expect(state.result?.by).toBe('wickets');

    const cards = buildScorecard(balls, players);
    expect(cards).toHaveLength(2);
    expect(cards[0].runs).toBe(12);
    expect(cards[1].runs).toBe(13);
  });
});
