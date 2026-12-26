import { expect, test } from '@playwright/test';

const API = process.env.API_URL ?? 'http://127.0.0.1:8080';
const APP = process.env.APP_URL ?? 'http://127.0.0.1:5173';

test('fixture details API validates ids and returns scorecard + balls for completed matches', async ({ request }) => {
  const bad = await request.get(`${API}/api/tournament/fixtures/abc/details`);
  expect(bad.status()).toBe(400);

  const missing = await request.get(`${API}/api/tournament/fixtures/999/details`);
  expect(missing.status()).toBe(404);

  const tournamentRes = await request.get(`${API}/api/tournament`);
  expect(tournamentRes.ok()).toBeTruthy();
  const data = await tournamentRes.json();
  const completed = (data.fixtures ?? []).find((f: { status: string }) => f.status === 'completed');

  if (completed) {
    const detailRes = await request.get(`${API}/api/tournament/fixtures/${completed.id}/details`);
    expect(detailRes.ok()).toBeTruthy();
    const detail = await detailRes.json();
    expect(detail.fixture.id).toBe(completed.id);
    expect(Array.isArray(detail.cards)).toBeTruthy();
    expect(Array.isArray(detail.balls)).toBeTruthy();
    expect(detail.squads.A.length).toBeGreaterThan(0);
    expect(detail.squads.B.length).toBeGreaterThan(0);
  }
});

test('legal pages render a single global header without duplicates', async ({ page }) => {
  await page.goto(`${APP}/terms`);
  await expect(page.locator('header')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Terms and Conditions' })).toBeVisible();
});

test('completed past match route shows match ended read-only state on Chat tab', async ({ page, request }) => {
  const tournamentRes = await request.get(`${API}/api/tournament`);
  if (!tournamentRes.ok()) return;
  const data = await tournamentRes.json();
  const completed = (data.fixtures ?? []).find((f: { status: string }) => f.status === 'completed');
  if (!completed) return;

  await page.goto(`${APP}/past/${completed.id}`);
  const chatTab = page.getByRole('tab', { name: /chat/i });
  await expect(chatTab).toBeVisible();
  await chatTab.click();
  await expect(page.getByText(/match (already )?ended/i).first()).toBeVisible();
});
