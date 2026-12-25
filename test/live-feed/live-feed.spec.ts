import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8080';

test.describe('Live Feed & Data Model', () => {
  test('GET /api/health returns status ok', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/health`);
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  test('GET /api/matches includes the live demo match', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/matches`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.matches)).toBe(true);
    expect(body.matches.some((m: { id: string }) => m.id === 'demo')).toBe(true);
  });

  test('GET /api/matches/demo/balls returns ascending seq and supports pagination', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/matches/demo/balls?since=0&limit=10`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.balls)).toBe(true);
    expect(body.balls.length).toBeLessThanOrEqual(10);
    for (let i = 1; i < body.balls.length; i += 1) {
      expect(body.balls[i].seq).toBeGreaterThan(body.balls[i - 1].seq);
    }
  });

  test('GET /api/metrics returns latency percentiles', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/metrics`);
    expect(res.status()).toBe(200);
    const metrics = await res.json();
    expect(typeof metrics.p95Ms).toBe('number');
    expect(typeof metrics.totalRequests).toBe('number');
  });
});
