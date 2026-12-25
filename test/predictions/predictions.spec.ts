import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8080';

test.describe('Predictions & Leaderboard', () => {
  test('returns leaderboard array for demo match', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/matches/demo/leaderboard`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.leaderboard)).toBe(true);
  });

  test('requires authentication to submit an over prediction', async ({ request }) => {
    const res = await request.post(`${API_URL}/api/matches/demo/predictions`, {
      data: { innings: 1, over: 19, bucket: '6-10' },
    });
    expect(res.status()).toBe(401);
  });

  test('rejects invalid run bucket values with 400', async ({ request }) => {
    const email = `pred-${Date.now()}@example.com`;
    const signup = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Pred Fan' },
    });
    const { token } = await signup.json();

    const res = await request.post(`${API_URL}/api/matches/demo/predictions`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { innings: 1, over: 19, bucket: '99-100' },
    });
    expect(res.status()).toBe(400);
  });
});
