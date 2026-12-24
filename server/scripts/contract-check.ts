// Checks the API contract the reviewers use. Run against a live server:
//   npx tsx scripts/contract-check.ts [baseUrl]
const base = (process.argv[2] ?? 'http://localhost:8080').replace(/\/$/, '');
const MATCH = 'demo';
let failures = 0;

const ok = (name: string, pass: boolean, note = '') => {
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${note ? ` — ${note}` : ''}`);
};

async function call(path: string, init: RequestInit = {}) {
  const res = await fetch(`${base}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

const email = `check-${Date.now()}@krikbuzz.test`;
const password = 'cricket12345';

const health = await call('/health');
ok('GET /api/health', health.status === 200 && health.body?.status === 'ok');

const signup = await call('/auth/signup', { method: 'POST', body: JSON.stringify({ email, password, name: 'Contract Fan' }) });
ok('POST /api/auth/signup', signup.status === 201 || signup.status === 200, `status ${signup.status}`);
const token: string = signup.body?.token;
ok('signup returns token and user', Boolean(token && signup.body?.user?.email));

const login = await call('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
ok('POST /api/auth/login', login.status === 200 && Boolean(login.body?.token));

const auth = { Authorization: `Bearer ${token}` };
const matches = await call('/matches');
ok('GET /api/matches', matches.status === 200 && Array.isArray(matches.body?.matches));

const balls = await call(`/matches/${MATCH}/balls?since=0`);
ok('GET /api/matches/:id/balls?since=0', balls.status === 200 && Array.isArray(balls.body?.balls));
const last = balls.body?.balls?.at(-1);
ok('balls carry an increasing integer seq', typeof last?.seq === 'number');
if (last) {
  const newer = await call(`/matches/${MATCH}/balls?since=${last.seq}`);
  ok('?since returns only newer balls', (newer.body?.balls ?? []).every((b: { seq: number }) => b.seq > last.seq));
}

// Predictions: the over that has not started yet.
const nextOver = (last?.innings ?? 1) === (last?.innings ?? 1) ? (last?.over ?? 0) + 1 : 1;
const predicted = await call(`/matches/${MATCH}/predictions`, {
  method: 'POST',
  headers: auth,
  body: JSON.stringify({ innings: last?.innings ?? 1, over: nextOver, bucket: '6-10' }),
});
ok('POST /predictions before the over', predicted.status === 201, `status ${predicted.status} ${JSON.stringify(predicted.body)}`);

const again = await call(`/matches/${MATCH}/predictions`, {
  method: 'POST',
  headers: auth,
  body: JSON.stringify({ innings: last?.innings ?? 1, over: nextOver, bucket: '11+' }),
});
ok('second pick for one over is refused', again.status === 409, `status ${again.status}`);

const locked = await call(`/matches/${MATCH}/predictions`, {
  method: 'POST',
  headers: auth,
  body: JSON.stringify({ innings: last?.innings ?? 1, over: Math.max(1, (last?.over ?? 1) - 1), bucket: '0-5' }),
});
ok('pick for a started over is refused', locked.status === 409, `status ${locked.status}`);

const board = await call(`/matches/${MATCH}/leaderboard`);
ok('GET /leaderboard', board.status === 200 && Array.isArray(board.body?.leaderboard));
ok('leaderboard lists the fan', (board.body?.leaderboard ?? []).some((r: { picks: number }) => r.picks > 0));

const chat = await call(`/matches/${MATCH}/chat`, { method: 'POST', headers: auth, body: JSON.stringify({ text: 'Good over, keep it tight!' }) });
ok('POST /chat', chat.status === 201, `status ${chat.status}`);

const abuse = await call(`/matches/${MATCH}/chat`, { method: 'POST', headers: auth, body: JSON.stringify({ text: 'you are a stupid fan' }) });
ok('abuse is blocked with 422', abuse.status === 422, `status ${abuse.status}`);

let limited = 0;
for (let i = 0; i < 6; i++) {
  const res = await call(`/matches/${MATCH}/chat`, { method: 'POST', headers: auth, body: JSON.stringify({ text: `message ${i}` }) });
  if (res.status === 429) limited++;
}
ok('chat rate limit returns 429 after 5 in 10s', limited >= 1, `${limited} of 6 refused`);

const ask = await call(`/matches/${MATCH}/ask`, { method: 'POST', headers: auth, body: JSON.stringify({ question: 'Who is the top scorer?' }) });
ok('POST /ask answers from stored data', ask.status === 200 && typeof ask.body?.answer === 'string' && !/undefined|NaN/.test(ask.body.answer), ask.body?.answer);

const refuse = await call(`/matches/${MATCH}/ask`, { method: 'POST', headers: auth, body: JSON.stringify({ question: 'Will it rain tomorrow in Mumbai?' }) });
ok('POST /ask refuses unknown questions', refuse.status === 200 && /stored ball data/i.test(refuse.body?.answer ?? ''));

const blocked = await call(`/matches/${MATCH}/simulate`, { method: 'POST', headers: auth, body: JSON.stringify({ action: 'start' }) });
ok('POST /simulate is admin only', blocked.status === 403, `status ${blocked.status}`);

const noAuth = await call(`/matches/${MATCH}/chat`, { method: 'POST', body: JSON.stringify({ text: 'hello' }) });
ok('chat needs a token', noAuth.status === 401, `status ${noAuth.status}`);

const unknown = await call('/matches/nope/balls');
ok('unknown match is a 404', unknown.status === 404);

console.log(failures ? `\n${failures} check(s) failed` : '\nAll contract checks passed');
process.exit(failures ? 1 : 0);
