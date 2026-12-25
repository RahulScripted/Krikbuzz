import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8080';

test.describe('Fan Chat Moderation & Rate Limit', () => {
  test('accepts safe chat message and strips HTML tags', async ({ request }) => {
    const email = `chat-${Date.now()}@example.com`;
    const signup = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Chat Fan' },
    });
    const { token } = await signup.json();

    const res = await request.post(`${API_URL}/api/matches/demo/chat`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { text: '<b>Great shot!</b>' },
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.message.text).not.toContain('<b>');
  });

  test('blocks abusive message with 422', async ({ request }) => {
    const email = `mod-${Date.now()}@example.com`;
    const signup = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Mod Fan' },
    });
    const { token } = await signup.json();

    const res = await request.post(`${API_URL}/api/matches/demo/chat`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { text: 'You are a stupid idiot' },
    });
    expect(res.status()).toBe(422);
  });

  test('enforces 5 messages per 10 seconds rate limit with 429', async ({ request }) => {
    const email = `rate-${Date.now()}@example.com`;
    const signup = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Rate Fan' },
    });
    const { token } = await signup.json();

    let saw429 = false;
    for (let i = 0; i < 7; i += 1) {
      const res = await request.post(`${API_URL}/api/matches/demo/chat`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { text: `Safe cheer ${i}` },
      });
      if (res.status() === 429) {
        saw429 = true;
        break;
      }
    }
    expect(saw429).toBe(true);
  });
});
