import { expect, test } from '@playwright/test';

const API = (process.env.API_URL ?? process.env.BASE_URL ?? 'http://127.0.0.1:8080').replace(/\/$/, '');

test('post-deploy smoke check: health, tournament, security headers & AI assistant latency', async ({ request }) => {
  // 1. Health & hidden Express version
  const health = await request.get(`${API}/api/health`);
  expect(health.status()).toBe(200);
  expect(health.headers()['x-powered-by']).toBeUndefined();
  expect(health.headers()['x-content-type-options']).toBe('nosniff');
  expect(health.headers()['x-frame-options']).toBe('DENY');

  // 2. Tournament endpoint responsive
  const tour = await request.get(`${API}/api/tournament`);
  expect(tour.status()).toBe(200);
  const tourBody = await tour.json();
  expect(Array.isArray(tourBody.fixtures)).toBe(true);

  // 3. Measure live POST /api/assistant latency
  const started = Date.now();
  const ai = await request.post(`${API}/api/assistant`, {
    data: { question: 'What is the current live score?', matchId: 'demo' },
  });
  const latencyMs = Date.now() - started;
  expect(ai.status()).toBe(200);
  const aiBody = await ai.json();
  expect(typeof aiBody.answer).toBe('string');
  expect(aiBody.answer.length).toBeGreaterThan(0);
  console.log(`[post-deploy] POST /api/assistant latency: ${latencyMs} ms (source=${aiBody.source ?? 'unknown'})`);
});
