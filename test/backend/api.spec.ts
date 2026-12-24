import { expect, test } from '@playwright/test';

test('health and match contract return expected shapes', async ({ request }) => {
  const health = await request.get('/api/health');
  expect(health.ok()).toBeTruthy();
  expect(await health.json()).toEqual({ status: 'ok' });
  expect(health.headers()['x-frame-options']).toBe('DENY');
  expect(health.headers()['x-content-type-options']).toBe('nosniff');

  const matchesResponse = await request.get('/api/matches');
  expect(matchesResponse.ok()).toBeTruthy();
  const matches = (await matchesResponse.json()).matches as { id: string }[];
  expect(matches.some((match) => match.id === 'demo')).toBeTruthy();

  const historyResponse = await request.get('/api/matches/demo/balls?since=0');
  expect(historyResponse.ok()).toBeTruthy();
  const balls = (await historyResponse.json()).balls as { seq: number }[];
  expect(balls.every((ball, index) => Number.isInteger(ball.seq) && (index === 0 || ball.seq > balls[index - 1].seq))).toBeTruthy();
  expect((await request.get('/api/matches/demo/summaries')).ok()).toBeTruthy();
});

test('signup, login, and bearer protected Ask contract work for a fan', async ({ request }) => {
  const email = `pw-${Date.now()}-${Math.random().toString(16).slice(2)}@krikbuzz.test`;
  const credentials = { email, password: 'Cricket-test-123!', name: 'Playwright Fan' };
  const signup = await request.post('/api/auth/signup', { data: credentials });
  expect(signup.status()).toBe(201);
  const created = await signup.json();
  expect(created.user.role).toBe('fan');
  expect(typeof created.token).toBe('string');

  const login = await request.post('/api/auth/login', { data: { email, password: credentials.password } });
  expect(login.ok()).toBeTruthy();
  const session = await login.json();
  const answer = await request.post('/api/matches/demo/ask', {
    headers: { Authorization: `Bearer ${session.token}` },
    data: { question: 'Will it rain tomorrow?' },
  });
  expect(answer.ok()).toBeTruthy();
  expect((await answer.json()).answer).toMatch(/stored ball data/i);
});

test('fan chat persists, blocks abuse, and enforces the 5-in-10-second limit', async ({ request }) => {
  const email = `pw-chat-${Date.now()}@krikbuzz.test`;
  const signup = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-test-123!', name: 'Chat Test Fan' } });
  const { token } = await signup.json();
  const headers = { Authorization: `Bearer ${token}` };

  const accepted = await request.post('/api/matches/demo/chat', { headers, data: { text: 'Lovely cover drive!' } });
  expect(accepted.status()).toBe(201);
  const history = await request.get('/api/matches/demo/chat');
  expect((await history.json()).messages.some((message: { text: string }) => message.text === 'Lovely cover drive!')).toBeTruthy();

  const abuse = await request.post('/api/matches/demo/chat', { headers, data: { text: 'You are a stupid fan' } });
  expect(abuse.status()).toBe(422);

  const rateEmail = `pw-rate-${Date.now()}@krikbuzz.test`;
  const rateSignup = await request.post('/api/auth/signup', { data: { email: rateEmail, password: 'Cricket-test-123!', name: 'Rate Test Fan' } });
  const rateToken = (await rateSignup.json()).token as string;
  const outcomes: number[] = [];
  for (let i = 0; i < 6; i += 1) {
    const response = await request.post('/api/matches/demo/chat', {
      headers: { Authorization: `Bearer ${rateToken}` },
      data: { text: `Safe chat message ${i}` },
    });
    outcomes.push(response.status());
  }
  expect(outcomes.slice(0, 5).every((status) => status === 201)).toBeTruthy();
  expect(outcomes[5]).toBe(429);
});

test('prediction is accepted once and duplicate pick is rejected', async ({ request }) => {
  const email = `pw-predict-${Date.now()}@krikbuzz.test`;
  const signup = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-test-123!', name: 'Prediction Test Fan' } });
  const { token } = await signup.json();
  const headers = { Authorization: `Bearer ${token}` };
  const pick = { innings: 2, over: 20, bucket: '6-10' };
  const first = await request.post('/api/matches/demo/predictions', { headers, data: pick });
  expect(first.status()).toBe(201);
  const duplicate = await request.post('/api/matches/demo/predictions', { headers, data: { ...pick, bucket: '11+' } });
  expect(duplicate.status()).toBe(409);
  const board = await request.get('/api/matches/demo/leaderboard');
  expect(board.ok()).toBeTruthy();
});

test('WebSocket catch-up replays every stored ball after the requested sequence', async ({ page, request, baseURL }) => {
  const history = await request.get('/api/matches/demo/balls?since=0');
  expect(history.ok()).toBeTruthy();
  const balls = (await history.json()).balls as { seq: number }[];
  test.skip(balls.length < 3, 'Need at least three deliveries to verify replay.');
  const since = balls.at(-3)!.seq - 1;
  const expected = balls.filter((ball) => ball.seq > since).map((ball) => ball.seq);
  const wsUrl = new URL('/ws', baseURL!);
  wsUrl.protocol = wsUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  wsUrl.searchParams.set('matchId', 'demo');
  wsUrl.searchParams.set('since', String(since));

  await page.goto('http://127.0.0.1:5174/');
  const replayed = await page.evaluate(async (url) => new Promise<number[]>((resolve, reject) => {
    const ws = new WebSocket(url);
    const seqs: number[] = [];
    const timeout = window.setTimeout(() => { ws.close(); reject(new Error('WebSocket replay timed out')); }, 8000);
    ws.onmessage = (event) => {
      const message = JSON.parse(String(event.data)) as { type: string; seq?: number };
      if (message.type === 'ball' && message.seq) {
        seqs.push(message.seq);
        if (seqs.length >= 3) { window.clearTimeout(timeout); ws.close(); resolve(seqs); }
      }
    };
    ws.onerror = () => { window.clearTimeout(timeout); reject(new Error('WebSocket connection failed')); };
  }), wsUrl.toString());
  expect(replayed.slice(0, 3)).toEqual(expected.slice(0, 3));
});

test('match detail returns both teams, squads, current score and scorecard fields', async ({ request }) => {
  const response = await request.get('/api/matches/demo');
  expect(response.status()).toBe(200);
  const detail = await response.json();
  expect(detail.teamA).toBeTruthy();
  expect(detail.teamB).toBeTruthy();
  expect(detail.squads[detail.teamA]).toHaveLength(11);
  expect(detail.squads[detail.teamB]).toHaveLength(11);
  expect(detail.score).toMatchObject({ innings: expect.any(Number), runs: expect.any(Number), wickets: expect.any(Number), overs: expect.any(String) });
  expect(Array.isArray(detail.scorecard)).toBeTruthy();
});

test('ball history rejects malformed cursors and returns only increasing sequences after since', async ({ request }) => {
  const invalid = await request.get('/api/matches/demo/balls?since=-1');
  expect(invalid.status()).toBe(400);
  const first = await request.get('/api/matches/demo/balls?since=0');
  const balls = (await first.json()).balls as { seq: number }[];
  if (balls.length) {
    const after = await request.get(`/api/matches/demo/balls?since=${balls[0].seq}`);
    const later = (await after.json()).balls as { seq: number }[];
    expect(later.every((ball) => ball.seq > balls[0].seq)).toBeTruthy();
  }
});

test('commentary endpoint returns valid stored delivery lines in sequence order', async ({ request }) => {
  const response = await request.get('/api/matches/demo/commentary?since=0');
  expect(response.ok()).toBeTruthy();
  const lines = (await response.json()).commentary as { seq: number; text: string }[];
  expect(Array.isArray(lines)).toBeTruthy();
  expect(lines.every((line, i) => Number.isInteger(line.seq) && line.text.length > 0 && (i === 0 || line.seq > lines[i - 1].seq))).toBeTruthy();
  expect((await request.get('/api/matches/demo/commentary?since=not-a-number')).status()).toBe(400);
});

test('invalid signup values are rejected before account creation', async ({ request }) => {
  const badEmail = await request.post('/api/auth/signup', { data: { email: 'bad-email', password: 'Valid-Password-123!', name: 'Fan Name' } });
  const badPassword = await request.post('/api/auth/signup', { data: { email: `pw-${Date.now()}@krikbuzz.test`, password: 'short', name: 'Fan Name' } });
  const badName = await request.post('/api/auth/signup', { data: { email: `pw-${Date.now()}-script@krikbuzz.test`, password: 'Valid-Password-123!', name: '<script>alert(1)</script>' } });
  expect(badEmail.status()).toBe(400);
  expect(badPassword.status()).toBe(400);
  expect(badName.status()).toBe(400);
});

test('signup accepts supported name punctuation and special characters in passwords', async ({ request }) => {
  const email = `pw-special-${Date.now()}@krikbuzz.test`;
  const created = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-123!@#', name: "Ravi O'Neil" } });
  expect(created.status()).toBe(201);
  const login = await request.post('/api/auth/login', { data: { email, password: 'Cricket-123!@#' } });
  expect(login.status()).toBe(200);
});

test('duplicate signup email is rejected and invalid login has a generic response', async ({ request }) => {
  const email = `pw-duplicate-${Date.now()}@krikbuzz.test`;
  const body = { email, password: 'Cricket-test-123!', name: 'Duplicate Fan' };
  expect((await request.post('/api/auth/signup', { data: body })).status()).toBe(201);
  const duplicate = await request.post('/api/auth/signup', { data: body });
  expect(duplicate.status()).toBe(409);
  const wrong = await request.post('/api/auth/login', { data: { email, password: 'Wrong-password-123!' } });
  const unknown = await request.post('/api/auth/login', { data: { email: `nobody-${Date.now()}@krikbuzz.test`, password: 'Wrong-password-123!' } });
  expect(wrong.status()).toBe(401);
  expect(unknown.status()).toBe(401);
  expect((await wrong.json()).message).toBe((await unknown.json()).message);
});

test('auth me and fan-only features reject missing and invalid bearer tokens', async ({ request }) => {
  expect((await request.get('/api/auth/me')).status()).toBe(401);
  const headers = { Authorization: 'Bearer invalid-token' };
  expect((await request.get('/api/auth/me', { headers })).status()).toBe(401);
  expect((await request.post('/api/matches/demo/ask', { headers, data: { question: 'Who is batting?' } })).status()).toBe(401);
  expect((await request.post('/api/matches/demo/chat', { headers, data: { text: 'Hello' } })).status()).toBe(401);
});

test('team vote results are public while submitting a vote requires a fan session', async ({ request }) => {
  expect((await request.get('/api/matches/demo/team-votes')).status()).toBe(200);
  expect((await request.post('/api/matches/demo/team-votes', { data: { kind: 'winner', team: 'A' } })).status()).toBe(401);
});

test('winner picks and favourite-team support are independent and can be changed', async ({ request }) => {
  const email = `pw-team-votes-${Date.now()}@krikbuzz.test`;
  const signup = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-test-123!', name: 'Team Vote Fan' } });
  const { token } = await signup.json();
  const headers = { Authorization: `Bearer ${token}` };
  const winner = await request.post('/api/matches/demo/team-votes', { headers, data: { kind: 'winner', team: 'A' } });
  expect(winner.status()).toBe(200);
  const favorite = await request.post('/api/matches/demo/team-votes', { headers, data: { kind: 'favorite', team: 'B' } });
  expect(favorite.status()).toBe(200);
  let state = await favorite.json();
  expect(state.myVotes).toMatchObject({ winner: { team: 'A' }, favorite: { team: 'B' } });
  expect(state.outcome.total).toBeGreaterThanOrEqual(1);
  expect(state.favorite.total).toBeGreaterThanOrEqual(1);
  await request.post('/api/matches/demo/team-votes', { headers, data: { kind: 'winner', team: 'B' } });
  state = await (await request.get('/api/matches/demo/team-votes', { headers })).json();
  expect(state.myVotes.winner.team).toBe('B');
  expect(state.myVotes.favorite.team).toBe('B');
});

test('team vote endpoint rejects invalid vote kinds and team ids', async ({ request }) => {
  const email = `pw-team-invalid-${Date.now()}@krikbuzz.test`;
  const signup = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-test-123!', name: 'Team Invalid Fan' } });
  const headers = { Authorization: `Bearer ${(await signup.json()).token}` };
  expect((await request.post('/api/matches/demo/team-votes', { headers, data: { kind: 'winner', team: 'C' } })).status()).toBe(400);
  expect((await request.post('/api/matches/demo/team-votes', { headers, data: { kind: 'best', team: 'A' } })).status()).toBe(400);
});

test('run bucket prediction rejects invalid buckets, bad innings and out-of-range overs', async ({ request }) => {
  const email = `pw-invalid-pick-${Date.now()}@krikbuzz.test`;
  const signup = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-test-123!', name: 'Invalid Pick Fan' } });
  const headers = { Authorization: `Bearer ${(await signup.json()).token}` };
  expect((await request.post('/api/matches/demo/predictions', { headers, data: { innings: 1, over: 20, bucket: '5-9' } })).status()).toBe(400);
  expect((await request.post('/api/matches/demo/predictions', { headers, data: { innings: 3, over: 20, bucket: '6-10' } })).status()).toBe(400);
  expect((await request.post('/api/matches/demo/predictions', { headers, data: { innings: 1, over: 51, bucket: '6-10' } })).status()).toBe(400);
});

test('chat validates empty and overlong messages and preserves harmless text literally', async ({ request }) => {
  const email = `pw-chat-validate-${Date.now()}@krikbuzz.test`;
  const signup = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-test-123!', name: 'Chat Validation Fan' } });
  const headers = { Authorization: `Bearer ${(await signup.json()).token}` };
  expect((await request.post('/api/matches/demo/chat', { headers, data: { text: '   ' } })).status()).toBe(400);
  expect((await request.post('/api/matches/demo/chat', { headers, data: { text: 'x'.repeat(281) } })).status()).toBe(400);
  const htmlText = '<b>great innings</b>';
  const response = await request.post('/api/matches/demo/chat', { headers, data: { text: htmlText } });
  expect(response.status()).toBe(201);
  expect((await response.json()).message.text).toBe(htmlText);
});

test('Ask match validates question bounds and returns an answer for a supported score query', async ({ request }) => {
  const email = `pw-ask-valid-${Date.now()}@krikbuzz.test`;
  const signup = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-test-123!', name: 'Ask Validation Fan' } });
  const headers = { Authorization: `Bearer ${(await signup.json()).token}` };
  expect((await request.post('/api/matches/demo/ask', { headers, data: { question: 'x' } })).status()).toBe(400);
  expect((await request.post('/api/matches/demo/ask', { headers, data: { question: 'x'.repeat(201) } })).status()).toBe(400);
  const answer = await request.post('/api/matches/demo/ask', { headers, data: { question: 'What is the score?' } });
  expect(answer.status()).toBe(200);
  expect((await answer.json()).answer.length).toBeGreaterThan(0);
});

test('unknown match and unknown route return user-safe 404 responses', async ({ request }) => {
  expect((await request.get('/api/matches/no-such-match')).status()).toBe(404);
  expect((await request.get('/api/no-such-endpoint')).status()).toBe(404);
});

test('fan role cannot use admin simulation controls', async ({ request }) => {
  const email = `pw-fan-admin-${Date.now()}@krikbuzz.test`;
  const signup = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-test-123!', name: 'Not Admin Fan' } });
  const headers = { Authorization: `Bearer ${(await signup.json()).token}` };
  expect((await request.post('/api/matches/demo/simulate', { headers, data: { action: 'stop' } })).status()).toBe(403);
});

test('fan role cannot change simulator speed', async ({ request }) => {
  const email = `pw-admin-speed-${Date.now()}@krikbuzz.test`;
  const signup = await request.post('/api/auth/signup', { data: { email, password: 'Cricket-test-123!', name: 'Speed Fan' } });
  const fanHeaders = { Authorization: `Bearer ${(await signup.json()).token}` };
  expect((await request.post('/api/matches/demo/simulate', { headers: fanHeaders, data: { action: 'speed', intervalMs: 3500 } })).status()).toBe(403);
});

test('health and match responses include CSP and cache-safe security headers', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(response.headers()['x-frame-options']).toBe('DENY');
  expect(response.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
  const auth = await request.post('/api/auth/login', { data: { email: 'unknown@krikbuzz.test', password: 'wrong' } });
  expect(auth.headers()['cache-control']).toContain('no-store');
});
