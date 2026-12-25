import { test, expect } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:8080';

test.describe('AI Grounding & Summaries', () => {
  test('answers match score question from stored data', async ({ request }) => {
    const email = `ai-${Date.now()}@example.com`;
    const signup = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'AI Fan' },
    });
    const { token } = await signup.json();

    const res = await request.post(`${API_URL}/api/matches/demo/ask`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { question: 'What is the current score?' },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(typeof body.answer).toBe('string');
    expect(body.answer.length).toBeGreaterThan(5);
  });

  test('refuses unanswerable external trivia instead of hallucinating', async ({ request }) => {
    const email = `refuse-${Date.now()}@example.com`;
    const signup = await request.post(`${API_URL}/api/auth/signup`, {
      data: { email, password: 'Password123!', name: 'Refuse Fan' },
    });
    const { token } = await signup.json();

    const res = await request.post(`${API_URL}/api/matches/demo/ask`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { question: 'Who won the 1992 football world cup?' },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.answer.toLowerCase()).toMatch(/only|cannot|can't|don't|match data|no data/);
  });

  test('returns innings summaries endpoint', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/matches/demo/summaries`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.summaries)).toBe(true);
  });
});
