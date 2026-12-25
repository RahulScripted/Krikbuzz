import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8080';

test.describe('Admin Console RBAC & Operations', () => {
  test('denies unauthenticated access to admin overview', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/admin/overview`);
    expect(res.status()).toBe(401);
  });

  test('denies fan token from admin endpoints and simulator control', async ({ request }) => {
    const email = `nonadmin-${Date.now()}@example.com`;
    const signup = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Regular Fan' },
    });
    const { token } = await signup.json();

    const overview = await request.get(`${API_URL}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(overview.status()).toBe(403);

    const sim = await request.post(`${API_URL}/api/matches/demo/simulate`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { action: 'stop' },
    });
    expect(sim.status()).toBe(403);
  });
});
