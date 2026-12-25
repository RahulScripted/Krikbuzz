import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { GeminiAssistant } from '../src/social/gemini.js';

function makeTestApp() {
  const config = loadConfig({
    APP_ENV: 'test',
    DATABASE_URL: 'postgres://user:pass@localhost:5432/krikbuzz',
    JWT_SECRET: 'test-secret-that-is-at-least-32-characters-long',
  });
  return createApp({
    config,
    db: {} as never,
    matches: { has: () => false, ids: () => [] } as never,
    simulators: new Map(),
    social: {} as never,
  });
}

describe('app middleware & circuit breaker', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('attaches X-Request-Id and serves health and p95 metrics', async () => {
    const app = makeTestApp();
    const health = await request(app).get('/api/health').set('X-Request-Id', 'corr-123');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: 'ok' });
    expect(health.headers['x-request-id']).toBe('corr-123');

    const metrics = await request(app).get('/api/metrics');
    expect(metrics.status).toBe(200);
    expect(metrics.body.totalRequests).toBeGreaterThanOrEqual(1);
    expect(typeof metrics.body.p95Ms).toBe('number');
  });

  it('opens GeminiAssistant circuit breaker after 3 consecutive failures', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'));
    const ai = new GeminiAssistant('fake-key');
    expect(ai.circuitState).toBe('closed');

    await ai.siteAnswer('What is Krikbuzz?');
    await ai.siteAnswer('What is Krikbuzz?');
    await ai.siteAnswer('What is Krikbuzz?');
    expect(ai.circuitState).toBe('open');

    const callsBeforeOpen = fetchSpy.mock.calls.length;
    const fallback = await ai.siteAnswer('What is Krikbuzz?');
    expect(fallback.source).toBe('local');
    expect(fetchSpy.mock.calls.length).toBe(callsBeforeOpen);
  });
});
