import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8080';

test.describe('Auth & Roles', () => {
  test('signs up a new fan and returns bearer token + fan role', async ({ request }) => {
    const email = `auth-${Date.now()}@example.com`;
    const res = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Auth Test Fan' },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.token).toBeTruthy();
    expect(body.user.role).toBe('fan');
    expect(body.user.email).toBe(email);
  });

  test('rejects duplicate signup email with 409', async ({ request }) => {
    const email = `dup-${Date.now()}@example.com`;
    const first = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Dup Fan' },
    });
    expect(first.status()).toBe(201);

    const second = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Dup Fan' },
    });
    expect(second.status()).toBe(409);
  });

  test('logs in with valid credentials and logs out cleanly', async ({ request }) => {
    const email = `login-${Date.now()}@example.com`;
    await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Login Fan' },
    });

    const loginRes = await request.post(`${API_URL}/api/auth/login`, {
      data: { email, password: 'Password123!' },
    });
    expect(loginRes.status()).toBe(200);
    const { token } = await loginRes.json();

    const logoutRes = await request.post(`${API_URL}/api/auth/logout`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {},
    });
    expect(logoutRes.status()).toBe(200);
  });

  test('denies fan from accessing admin-only birthday security check', async ({ request }) => {
    const email = `sec-${Date.now()}@example.com`;
    const signupRes = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Fan Sec' },
    });
    const { token } = await signupRes.json();

    const checkRes = await request.post(`${API_URL}/api/auth/admin-security-check`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { birthday: '2001-02-24' },
    });
    expect(checkRes.status()).toBe(403);
  });

  test('rejects wrong password with 401', async ({ request }) => {
    const res = await request.post(`${API_URL}/api/auth/login`, {
      data: { email: 'nonexistent@example.com', password: 'WrongPassword1!' },
    });
    expect(res.status()).toBe(401);
  });

  test('forgot-password always responds 200 and reset-password rejects invalid token with 400', async ({ request }) => {
    const forgot = await request.post(`${API_URL}/api/auth/forgot-password`, {
      data: { email: 'nonexistent@example.com' },
    });
    expect(forgot.status()).toBe(200);

    const reset = await request.post(`${API_URL}/api/auth/reset-password`, {
      data: { token: 'invalid.token.value', newPassword: 'NewStrongPassword1!' },
    });
    expect(reset.status()).toBe(400);
  });
});
