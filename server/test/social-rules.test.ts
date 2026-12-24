import { describe, expect, it } from 'vitest';
import type { BallMessage } from '../src/match/messages.js';
import { askIntent, bucketFor, commentaryFor, moderate, pointsFor } from '../src/social/rules.js';

const ball = (patch: Partial<BallMessage> = {}): BallMessage => ({
  type: 'ball',
  matchId: 'demo',
  seq: 7,
  cycle: 1,
  innings: 1,
  over: 3,
  ballInOver: 2,
  isLegal: true,
  runsBat: 1,
  extras: null,
  wicket: null,
  batter: { id: 1, name: 'Arjun Rao' },
  nonStriker: { id: 2, name: 'Rohan Desai' },
  bowler: { id: 9, name: 'Indranil Roy' },
  battingTeam: 'Bengaluru Blasters',
  freeHit: false,
  score: { runs: 24, wickets: 1, overs: '2.2', runRate: 10.29, target: null },
  createdAt: new Date(0).toISOString(),
  ...patch,
});

describe('bucketFor', () => {
  it('puts each over total in the right bucket', () => {
    expect(bucketFor(0)).toBe('0-5');
    expect(bucketFor(5)).toBe('0-5');
    expect(bucketFor(6)).toBe('6-10');
    expect(bucketFor(10)).toBe('6-10');
    expect(bucketFor(11)).toBe('11+');
  });
});

describe('pointsFor', () => {
  it('gives 10 for the exact bucket', () => {
    expect(pointsFor('6-10', '6-10')).toBe(10);
  });
  it('gives 3 for a bucket next to the actual one', () => {
    expect(pointsFor('0-5', '6-10')).toBe(3);
    expect(pointsFor('11+', '6-10')).toBe(3);
  });
  it('gives 0 for the far bucket', () => {
    expect(pointsFor('0-5', '11+')).toBe(0);
  });
});

describe('moderate', () => {
  it('lets normal chat through', () => {
    expect(moderate('What a shot! Come on Bengaluru').ok).toBe(true);
  });
  it('blocks abuse', () => {
    expect(moderate('you are a stupid fan').ok).toBe(false);
    expect(moderate('shut up and go die').ok).toBe(false);
  });
});

describe('askIntent', () => {
  it('routes the common questions', () => {
    expect(askIntent('Who is the top scorer?')).toBe('top_scorer');
    expect(askIntent('What does the chasing side need?')).toBe('target');
    expect(askIntent('What happened in the last over?')).toBe('last_over');
    expect(askIntent('Who won?')).toBe('result');
    expect(askIntent('What is the run rate?')).toBe('run_rate');
  });
  it('refuses what the data cannot answer', () => {
    expect(askIntent('Will it rain tomorrow in Mumbai?')).toBe('unknown');
  });
});

describe('commentaryFor', () => {
  it('describes a boundary from the ball data', () => {
    const four = commentaryFor(ball({ runsBat: 4, bowler: { id: 9, name: 'Indranil Roy', bowlingStyle: 'right-arm medium' } }));
    expect(four).toContain('Four! Arjun Rao');
    expect(four).toContain('extra-cover gap');
    expect(four).not.toContain('right-arm medium');
    expect(four).not.toContain('Indranil Roy');
    expect(commentaryFor(ball({ runsBat: 6 }))).toContain('high over long-on');
    expect(four).not.toContain('Bengaluru Blasters 24/1');
  });
  it('describes a wicket with the batter name', () => {
    const line = commentaryFor(ball({ wicket: { type: 'bowled', playerId: 1, playerName: 'Arjun Rao' } }));
    expect(line).toContain('Arjun Rao is beaten and the stumps are disturbed.');
  });
  it('describes the delivery without appending a scoreboard', () => {
    const line = commentaryFor(ball({ runsBat: 0 }));
    expect(line).toContain('Good length around off');
    expect(line).not.toContain('Over 2.2');
    expect(line).not.toContain('Indranil Roy');
    expect(line).toContain('Arjun Rao');
    expect(line).not.toContain('24/1');
  });
});
