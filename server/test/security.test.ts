import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { decryptAuthPayload, encryptAuthPayload } from '../src/auth/crypto.js';
import { signToken } from '../src/auth/tokens.js';
import { loadConfig } from '../src/config.js';

const JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';
const AES_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function makeApp(env: 'test' | 'prod' = 'test') {
  const config = loadConfig({
    APP_ENV: env,
    DATABASE_URL: 'postgres://user:pass@localhost:5432/krikbuzz',
    JWT_SECRET,
    CORS_ORIGIN: 'https://krikbuzz.live',
  });
  return createApp({
    config,
    db: { query: async () => ({ rows: [] }) } as never,
    matches: { has: () => false, ids: () => [] } as never,
    simulators: new Map(),
    social: {} as never,
  });
}

describe('security hardening & headers', () => {
  it('sets strict security headers and hides X-Powered-By', async () => {
    const app = makeApp('prod');
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-dns-prefetch-control']).toBe('off');
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(res.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['strict-transport-security']).toContain('max-age=31536000');
  });

  it('allows PATCH in CORS preflight for profile and password updates', async () => {
    const app = makeApp('test');
    const res = await request(app)
      .options('/api/auth/password')
      .set('Origin', 'https://krikbuzz.live');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe('https://krikbuzz.live');
    expect(res.headers['access-control-allow-methods']).toContain('PATCH');
  });

  it('sets no-store cache headers on auth endpoints', async () => {
    const app = makeApp('test');
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.headers['cache-control']).toBe('no-store, private');
    expect(res.headers['pragma']).toBe('no-cache');
  });

  it('rejects oversized JSON request bodies (> 16kb) with 413', async () => {
    const app = makeApp('test');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ data: 'x'.repeat(20_000) });
    expect(res.status).toBe(413);
  });

  it('enforces RBAC on admin routes (401 unauthenticated, 403 non-admin)', async () => {
    const app = makeApp('test');
    const noAuth = await request(app).get('/api/admin/overview');
    expect(noAuth.status).toBe(401);

    const fanToken = signToken(
      { id: 'fan-1', email: 'fan@example.com', name: 'Fan', role: 'fan' },
      JWT_SECRET,
    );
    const nonAdmin = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(nonAdmin.status).toBe(403);

    const diagNoAuth = await request(app).post('/api/admin/diagnostics');
    expect(diagNoAuth.status).toBe(401);

    const diagNonAdmin = await request(app)
      .post('/api/admin/diagnostics')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(diagNonAdmin.status).toBe(403);
  });

  it('allows admins to run POST /api/admin/diagnostics without leaking secrets', async () => {
    const app = makeApp('test');
    const adminToken = signToken(
      { id: 'admin-1', email: 'admin@example.com', name: 'Admin', role: 'admin' },
      JWT_SECRET,
    );
    const res = await request(app)
      .post('/api/admin/diagnostics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.summary.total).toBe(7);
    expect(Array.isArray(res.body.checks)).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain(JWT_SECRET);
  });

  it('encrypts and decrypts AES-256-GCM auth payloads and rejects tampering or wrong keys', () => {
    const secret = { email: 'fan@example.com', password: 'StrongPassword!1' };
    const encrypted = encryptAuthPayload(secret, AES_KEY);
    expect(encrypted.payload).toBeTypeOf('string');
    expect(encrypted.payload.split('.')).toHaveLength(3);
    expect(decryptAuthPayload(encrypted, AES_KEY)).toEqual(secret);

    const parts = encrypted.payload.split('.');
    const tampered = { payload: `${parts[0]}.${parts[1]}.${parts[2].slice(0, -1)}${parts[2].endsWith('A') ? 'B' : 'A'}` };
    expect(() => decryptAuthPayload(tampered, AES_KEY)).toThrow();
    expect(() => decryptAuthPayload(encrypted, 'f'.repeat(64))).toThrow();
  });
});
