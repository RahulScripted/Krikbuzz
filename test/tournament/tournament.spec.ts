import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8080';

test.describe('8-Team T20 Tournament', () => {
  test('GET /api/tournament returns 8 teams (4+4) and 16 fixtures with 3 matches per team', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/tournament`);
    expect(res.status()).toBe(200);
    const data = await res.json();

    expect(data.teams).toHaveLength(8);
    expect(data.groupA).toHaveLength(4);
    expect(data.groupB).toHaveLength(4);
    expect(data.fixtures).toHaveLength(16);

    const groupMatches = data.fixtures.filter((f: { stage: string }) => f.stage === 'group');
    expect(groupMatches).toHaveLength(12);

    // Verify every team plays exactly 3 group matches
    for (const team of data.teams) {
      const count = groupMatches.filter(
        (m: { teamA: string; teamB: string }) => m.teamA === team.name || m.teamB === team.name,
      ).length;
      expect(count).toBe(3);
    }

    // Verify knockout structure: 2 semis + 1 third place + 1 final
    expect(data.fixtures.filter((f: { stage: string }) => f.stage === 'semi')).toHaveLength(2);
    expect(data.fixtures.filter((f: { stage: string }) => f.stage === 'third')).toHaveLength(1);
    expect(data.fixtures.filter((f: { stage: string }) => f.stage === 'final')).toHaveLength(1);
  });

  test('live demo match stays synced with the active tournament fixture', async ({ request }) => {
    const matchesRes = await request.get(`${API_URL}/api/matches`);
    expect(matchesRes.status()).toBe(200);
    const matchesBody = await matchesRes.json();
    const demo = matchesBody.matches.find((m: { id: string }) => m.id === 'demo');
    expect(demo).toBeTruthy();

    const tRes = await request.get(`${API_URL}/api/tournament`);
    expect(tRes.status()).toBe(200);
    const tData = await tRes.json();
    expect(tData.activeFixture).toBeTruthy();
    expect(demo.teamA).toBe(tData.activeFixture.teamA);
    expect(demo.teamB).toBe(tData.activeFixture.teamB);
  });

  test('Tournament UI shows Group tables, scrollable 12 fixtures, Knockout bracket, and hides Leaderboard tab', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('tab', { name: /Tournament/i }).click();

    await expect(page.getByText('Krikbuzz T20 Champions Cup')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Group A', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Group B', exact: true })).toBeVisible();
    await expect(page.getByText('Group Stage Fixtures (Matches 1–12)')).toBeVisible();
    await expect(page.getByText('Knockout Bracket')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Semi-finals' }).locator('li').first()).toBeVisible();
    await expect(page.getByRole('list', { name: 'Grand Final' }).locator('li').first()).toBeVisible();
    await expect(page.getByRole('list', { name: 'Third place play-off' }).locator('li').first()).toBeVisible();

    // Leaderboard sub-tab must NOT appear while tournament is ongoing
    await expect(page.getByRole('tab', { name: /^Leaderboard$/i })).toHaveCount(0);
  });
});
