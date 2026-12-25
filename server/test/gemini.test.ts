import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiAssistant, SITE_SUPPORT } from '../src/social/gemini.js';
import type { BallMessage } from '../src/match/messages.js';

const ball = {
  matchId: 'demo', seq: 1, cycle: 1, innings: 1, over: 1, ballInOver: 1,
  battingTeam: 'Bengaluru Blasters', runsBat: 4, extras: null, wicket: null,
  freeHit: false, batter: { id: 1, name: 'Arjun Rao' }, bowler: { id: 2, name: 'Karan Malhotra' },
  score: { runs: 4, wickets: 0 }, isLegal: true,
} as unknown as BallMessage;

afterEach(() => vi.unstubAllGlobals());

describe('GeminiAssistant', () => {
  it('uses grounded local behavior without a configured key', async () => {
    const ai = new GeminiAssistant();
    expect(await ai.commentary(ball)).toMatchObject({ source: 'template' });
    expect(await ai.groundedAnswer('Who scored?', 'Arjun Rao has 4 runs.')).toBe('Arjun Rao has 4 runs.');
    expect(await ai.moderationBlocks('hello')).toBeNull();
    const summary = await ai.inningsSummary({
      innings: 1, battingTeam: 'A', runs: 42, wickets: 2, legalBalls: 36, overs: '6.0', runRate: 7, target: null,
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0, total: 0 },
      batting: [{ playerId: 1, name: 'Arjun Rao', runs: 24, balls: 12, fours: 2, sixes: 1, strikeRate: 200, out: false, howOut: null, bowlerId: null }],
      bowling: [{ playerId: 2, name: 'Sayan Chatterjee', legalBalls: 6, overs: '1.0', runs: 8, wickets: 1, economy: 8 }],
      fallOfWickets: [], overRuns: [{ over: 6, runs: 12, complete: true }],
    }, 'Bengaluru Blasters');
    expect(summary.highlights).toHaveLength(3);
    expect(summary.summary).toContain('42/2');
  });

  it('answers site, developer and live-match questions without a key', async () => {
    const ai = new GeminiAssistant();
    expect((await ai.siteAnswer('What is Krikbuzz?')).answer).toContain('cricket match centre');
    expect((await ai.siteAnswer('Who is the developer?')).answer).toContain('Rahul Goswami');
    expect((await ai.siteAnswer('Who is winning?', 'A vs B. A are 40/1 after 5 overs.')).answer).toContain('40/1');
    expect((await ai.siteAnswer('hi')).answer).toMatch(/Ask me about the match/);
    expect((await ai.siteAnswer('tell me a recipe')).answer).toBe(SITE_SUPPORT);
  });

  it('uses Gemini for ball-only commentary and rejects new numeric claims', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Arjun Rao sends the ball racing through extra cover for four.' }] } }] }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const ai = new GeminiAssistant('test-key');
    const result = await ai.commentary(ball);
    expect(result.source).toBe('gemini');
    expect(fetchMock.mock.calls[0][1].headers['x-goog-api-key']).toBe('test-key');

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Arjun Rao has 99 runs.' }] } }] }),
    });
    await expect(ai.groundedAnswer('Who scored?', 'Arjun Rao has 4 runs.')).resolves.toBe('Arjun Rao has 4 runs.');
  });

  it('classifies moderation responses and falls back on provider errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'BLOCK' }] } }] }) })
      .mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);
    const ai = new GeminiAssistant('test-key');
    await expect(ai.moderationBlocks('abusive message')).resolves.toBe(true);
    await expect(ai.moderationBlocks('normal message')).resolves.toBeNull();
  });
});
