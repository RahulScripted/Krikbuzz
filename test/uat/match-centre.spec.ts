import { expect, test } from '@playwright/test';
import { matchDetail } from './fixtures';

async function mockMatchPage(page: import('@playwright/test').Page) {
  await page.route('**/api/matches/demo', (route) => route.fulfill({ json: matchDetail }));
  await page.route('**/api/matches/demo/commentary**', (route) => route.fulfill({ json: { commentary: [] } }));
  await page.route('**/api/matches/demo/summaries', (route) => route.fulfill({ json: { cycle: 17, summaries: [] } }));
  await page.routeWebSocket('**/ws**', (socket) => {
    socket.send(JSON.stringify({ type: 'welcome', matchId: 'demo', lastSeq: 0, paused: false }));
  });
}

async function authenticateFan(page: import('@playwright/test').Page) {
  await page.addInitScript(() => localStorage.setItem('krikbuzz.token', 'uat-token'));
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: {
    user: { id: 'uat-user', email: 'fan@example.test', name: 'UAT Fan', role: 'fan' },
  } }));
}

test('fan can load the match and move between match tabs', async ({ page }) => {
  await mockMatchPage(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Bengaluru Blasters vs Kolkata Comets' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Live' })).toHaveAttribute('aria-selected', 'true');

  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.getByRole('tab', { name: 'Scorecard' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Scorecard' })).toBeVisible();
  await expect(page.getByText('No scorecard yet')).toBeVisible();
});

test('fan can read an innings summary and its three highlights', async ({ page }) => {
  await page.route('**/api/matches/demo', (route) => route.fulfill({ json: matchDetail }));
  await page.route('**/api/matches/demo/commentary**', (route) => route.fulfill({ json: { commentary: [] } }));
  await page.route('**/api/matches/demo/summaries', (route) => route.fulfill({
    json: {
      cycle: 17,
      summaries: [{ innings: 1, summary: 'Bengaluru Blasters closed on 42/2 after 6 overs.', highlights: ['42/2 after 6 overs.', 'Arjun Rao scored 24.', 'Sayan Chatterjee took 1 wicket.'] }],
    },
  }));
  await page.routeWebSocket('**/ws**', (socket) => socket.send(JSON.stringify({ type: 'welcome', matchId: 'demo', lastSeq: 0, paused: false })));
  await page.goto('/');
  const summary = page.getByRole('region', { name: 'AI innings summaries' });
  await expect(summary.getByRole('heading', { name: 'Innings 1 summary' })).toBeVisible();
  await expect(summary.locator('li')).toHaveCount(3);
});

test('fan can reveal and hide password and gets a debounced inline validation error', async ({ page }) => {
  await page.goto('/login');
  const password = page.locator('input[name="password"]');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Create one here' }).click();
  await page.getByLabel('Full name').fill('<script>');
  await expect(page.getByText(/Use 2–50 letters/)).toBeVisible();
});

test('failed match load shows a retry action and a friendly cricket interruption', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/matches/demo', (route) => {
    calls += 1;
    return route.fulfill({ status: 502, json: { error: 'upstream', message: 'proxy timeout' } });
  });
  await page.goto('/');
  await expect.poll(() => calls).toBeGreaterThan(0);
  await expect(page.getByRole('heading', { name: 'A little rain interruption!' })).toBeVisible({ timeout: 12_000 });
  await expect(page.getByText(/Play has been paused on our end/)).toBeVisible();
  await page.getByRole('button', { name: /Try again/ }).click();
  await expect.poll(() => calls).toBeGreaterThan(1);
});

test('predictions page shows live match factors and two separate team vote panels', async ({ page }) => {
  await authenticateFan(page);
  await mockMatchPage(page);
  await page.route('**/api/matches/demo/leaderboard', (route) => route.fulfill({ json: { cycle: 17, leaderboard: [] } }));
  const snapshot = {
    cycle: 17, result: null,
    outcome: { A: 3, B: 1, total: 4, percentA: 75, percentB: 25 },
    favorite: { A: 1, B: 3, total: 4, percentA: 25, percentB: 75 },
    myVotes: {}, winnerPoints: 0,
  };
  await page.route('**/api/matches/demo/team-votes', (route) => route.fulfill({ json: snapshot }));
  await page.goto('/');
  await page.getByRole('tab', { name: 'Predictions' }).click();
  await expect(page.getByText('Live match analysis')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Who will win?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Which team are you backing?' })).toBeVisible();
  await expect(page.getByText('Correct call earns 10 points')).toBeVisible();
  await expect(page.getByText('Change your support vote any time')).toBeVisible();
  await expect(page.getByText('75%').first()).toBeVisible();
});

test('fan chat offers quick ball calls and a horizontally scrollable animated reaction rail', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await authenticateFan(page);
  await mockMatchPage(page);
  await page.route('**/api/matches/demo/chat', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { messages: [] } });
    return route.fulfill({ status: 201, json: { message: { type: 'chat', id: 9, matchId: 'demo', user: { id: 'uat-user', name: 'UAT Fan' }, text: '6', createdAt: new Date().toISOString() } } });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Chat' }).click();
  const rail = page.getByRole('group', { name: 'Animated fan reactions' });
  await expect(rail.getByRole('button')).toHaveCount(12);
  expect(await rail.evaluate((element) => element.scrollWidth > element.clientWidth)).toBeTruthy();
  await expect(page.getByRole('button', { name: 'Send 6 reaction' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send W reaction' })).toBeVisible();
  await page.getByRole('button', { name: 'Send 6 reaction' }).click();
  await expect(page.getByLabel('Your message')).toBeEnabled();
});

test('chat animated love and negative reaction controls expose readable names', async ({ page }) => {
  await authenticateFan(page);
  await mockMatchPage(page);
  await page.route('**/api/matches/demo/chat', (route) => route.fulfill({ json: { messages: [] } }));
  await page.goto('/');
  await page.getByRole('tab', { name: 'Chat' }).click();
  await expect(page.getByRole('button', { name: 'Send Fire reaction' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send Love reaction' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send Dislike reaction' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send Angry reaction' })).toBeVisible();
});

test('quick ball reaction sends a chat message with the selected cricket value', async ({ page }) => {
  await authenticateFan(page);
  await mockMatchPage(page);
  let sentText = '';
  await page.route('**/api/matches/demo/chat', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { messages: [] } });
    sentText = (route.request().postDataJSON() as { text: string }).text;
    return route.fulfill({ status: 201, json: { message: { type: 'chat', id: 10, matchId: 'demo', user: { id: 'uat-user', name: 'UAT Fan' }, text: sentText, createdAt: new Date().toISOString() } } });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Chat' }).click();
  await page.getByRole('button', { name: 'Send W reaction' }).click();
  await expect.poll(() => sentText).toBe('W');
});

test('match detail exposes all tabs and squad teams for fan navigation', async ({ page }) => {
  await mockMatchPage(page);
  await page.goto('/');
  for (const name of ['Info', 'Live', 'Scorecard', 'Squads', 'Overs', 'Graphs', 'Predictions', 'Chat', 'Ask AI']) {
    await expect(page.getByRole('tab', { name })).toBeVisible();
  }
  await page.getByRole('tab', { name: 'Squads' }).click();
  await expect(page.getByRole('heading', { name: 'Playing XI Squads' })).toBeVisible();
  await expect(page.getByText('Bengaluru Blasters', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Kolkata Comets', { exact: true }).first()).toBeVisible();
});

test('scorecard empty state stays clear before any delivery', async ({ page }) => {
  await mockMatchPage(page);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Scorecard' }).click();
  await expect(page.getByRole('heading', { name: 'Scorecard' })).toBeVisible();
  await expect(page.getByText('No scorecard yet')).toBeVisible();
});

test('Ask AI question controls display a grounded response', async ({ page }) => {
  await authenticateFan(page);
  await mockMatchPage(page);
  await page.route('**/api/matches/demo/ask', (route) => route.fulfill({ json: { answer: 'Arjun Rao leads with 24 runs.' } }));
  await page.goto('/');
  await page.getByRole('tab', { name: 'Ask AI' }).click();
  await page.getByLabel('Your question').fill('Who is the top scorer?');
  await page.getByRole('button', { name: 'Ask AI', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Arjun Rao leads with 24 runs.' })).toBeVisible();
});

test('logout opens a confirmation dialog and cancel keeps the fan signed in', async ({ page }) => {
  await authenticateFan(page);
  await mockMatchPage(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('dialog', { name: 'Log out of Krikbuzz?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
});

test('fan winner pick and favourite vote are independent and winner button reflects the saved pick', async ({ page }) => {
  await authenticateFan(page);
  await mockMatchPage(page);
  await page.route('**/api/matches/demo/leaderboard', (route) => route.fulfill({ json: { cycle: 17, leaderboard: [] } }));
  let snapshot = {
    cycle: 17, result: null,
    outcome: { A: 0, B: 0, total: 0, percentA: 0, percentB: 0 },
    favorite: { A: 0, B: 0, total: 0, percentA: 0, percentB: 0 },
    myVotes: {} as Record<string, { team: 'A' | 'B'; points: number | null }>, winnerPoints: 0,
  };
  await page.route('**/api/matches/demo/team-votes', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: snapshot });
    const body = route.request().postDataJSON() as { kind: 'winner' | 'favorite'; team: 'A' | 'B' };
    snapshot = { ...snapshot, myVotes: { ...snapshot.myVotes, [body.kind]: { team: body.team, points: null } } };
    return route.fulfill({ json: snapshot });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Predictions' }).click();
  const winnerPanel = page.getByRole('heading', { name: 'Who will win?' }).locator('..').locator('..');
  await winnerPanel.getByRole('button').nth(1).click();
  await expect(winnerPanel.getByRole('button').nth(1)).toHaveAttribute('aria-pressed', 'true');
  const favoritePanel = page.getByRole('heading', { name: 'Which team are you backing?' }).locator('..').locator('..');
  await favoritePanel.getByRole('button').nth(0).click();
  await expect(favoritePanel.getByRole('button').nth(0)).toHaveAttribute('aria-pressed', 'true');
  expect(snapshot.myVotes).toMatchObject({ winner: { team: 'B' }, favorite: { team: 'A' } });
});

test('live delivery renders its ball commentary, outcome mark and updated score', async ({ page }) => {
  await page.route('**/api/matches/demo', (route) => route.fulfill({ json: matchDetail }));
  await page.route('**/api/matches/demo/commentary**', (route) => route.fulfill({ json: { commentary: [] } }));
  await page.route('**/api/matches/demo/summaries', (route) => route.fulfill({ json: { cycle: 17, summaries: [] } }));
  await page.routeWebSocket('**/ws**', (socket) => {
    socket.send(JSON.stringify({ type: 'welcome', matchId: 'demo', lastSeq: 0, paused: false }));
    socket.send(JSON.stringify({
      type: 'overIntro', matchId: 'demo', cycle: 17, innings: 1, over: 1, ballInOver: 1,
      battingTeam: 'Bengaluru Blasters', striker: { id: 1, name: 'Arjun Rao' },
      nonStriker: { id: 2, name: 'Vikram Shetty' },
      bowler: { id: 22, name: 'Indranil Roy', bowlingStyle: 'right-arm medium' },
    }));
    setTimeout(() => {
      socket.send(JSON.stringify({
        type: 'ball', matchId: 'demo', seq: 1, cycle: 17, innings: 1, over: 1, ballInOver: 1,
        isLegal: true, runsBat: 4, extras: null, wicket: null,
        batter: { id: 1, name: 'Arjun Rao' }, nonStriker: { id: 2, name: 'Vikram Shetty' },
        bowler: { id: 22, name: 'Indranil Roy' }, battingTeam: 'Bengaluru Blasters', freeHit: false,
        score: { runs: 4, wickets: 0, overs: '0.1', runRate: 24, target: null }, createdAt: new Date().toISOString(),
      }));
      socket.send(JSON.stringify({ type: 'commentary', matchId: 'demo', seq: 1, text: 'Over 1.1 — Indranil Roy, right-arm medium to Arjun Rao: Four! Arjun Rao drives through the extra-cover gap and beats the field to the rope.' }));
    }, 600);
  });
  await page.goto('/');
  const intro = page.getByRole('status').filter({ hasText: 'Indranil Roy is coming into the attack. Fielders are getting set.' });
  await expect(intro).toBeVisible();
  await expect(intro).toHaveCSS('font-weight', '400');
  await expect(intro).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(page.getByText(/Four! Arjun Rao drives through the extra-cover gap/)).toBeVisible();
  await expect(intro).toHaveCount(0);
  const delivery = page.getByRole('region', { name: 'Over 1' }).locator('ol li').first();
  await expect(delivery.locator('p').first()).toContainText(/Four! Arjun Rao/);
  await expect(delivery).not.toContainText('Indranil Roy');
  await expect(delivery.locator('p').first()).toHaveCSS('font-weight', '400');
  await expect(page.getByRole('region', { name: 'Over 1' }).locator('header')).toContainText('Indranil Roy');
  await expect(delivery).not.toContainText('4/0');
  await expect(page.getByText('4/0').first()).toBeVisible();
  await expect(delivery).not.toContainText('Over 1.1');
  await expect(page.getByRole('region', { name: 'Over 1' })).toBeVisible();
});

test('wicket pauses can show the incoming batter in a separate crease announcement', async ({ page }) => {
  await page.route('**/api/matches/demo', (route) => route.fulfill({ json: matchDetail }));
  await page.route('**/api/matches/demo/commentary**', (route) => route.fulfill({ json: { commentary: [] } }));
  await page.route('**/api/matches/demo/summaries', (route) => route.fulfill({ json: { cycle: 17, summaries: [] } }));
  await page.routeWebSocket('**/ws**', (socket) => {
    socket.send(JSON.stringify({ type: 'welcome', matchId: 'demo', lastSeq: 0, paused: false }));
    socket.send(JSON.stringify({
      type: 'ball', matchId: 'demo', seq: 1, cycle: 17, innings: 1, over: 1, ballInOver: 1,
      isLegal: true, runsBat: 0, extras: null,
      wicket: { type: 'caught', playerId: 1, playerName: 'Arjun Rao' },
      batter: { id: 1, name: 'Arjun Rao' }, nonStriker: { id: 2, name: 'Vikram Shetty' },
      bowler: { id: 22, name: 'Indranil Roy' }, battingTeam: 'Bengaluru Blasters', freeHit: false,
      score: { runs: 0, wickets: 1, overs: '0.1', runRate: 0, target: null }, createdAt: new Date().toISOString(),
    }));
    socket.send(JSON.stringify({
      type: 'batterIntro', matchId: 'demo', cycle: 17, innings: 1, over: 1, ballInOver: 2, afterSeq: 1,
      batter: { id: 3, name: 'Karan Malhotra', battingHand: 'right' },
    }));
  });
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: 'Karan Malhotra, right-handed batter, comes to the crease.' })).toBeVisible();
});

test('chat history renders an animated Noto reaction as an image with alt text', async ({ page }) => {
  await authenticateFan(page);
  await mockMatchPage(page);
  await page.route('**/api/matches/demo/chat', (route) => route.fulfill({ json: { messages: [
    { type: 'chat', id: 1, matchId: 'demo', user: { id: 'other', name: 'Other Fan' }, text: '🔥', createdAt: new Date().toISOString() },
  ] } }));
  await page.goto('/');
  await page.getByRole('tab', { name: 'Chat' }).click();
  await expect(page.getByRole('img', { name: 'Fire' })).toBeVisible();
});

test('fan message composer trims through its submit flow and sends typed text', async ({ page }) => {
  await authenticateFan(page);
  await mockMatchPage(page);
  let posted = '';
  await page.route('**/api/matches/demo/chat', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { messages: [] } });
    posted = (route.request().postDataJSON() as { text: string }).text;
    return route.fulfill({ status: 201, json: { message: { type: 'chat', id: 11, matchId: 'demo', user: { id: 'uat-user', name: 'UAT Fan' }, text: posted, createdAt: new Date().toISOString() } } });
  });
  await page.goto('/');
  await page.getByRole('tab', { name: 'Chat' }).click();
  await page.getByLabel('Your message').fill('  Great finish!  ');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect.poll(() => posted).toBe('Great finish!');
  await expect(page.getByLabel('Your message')).toHaveValue('');
});

test('mobile match centre stays within the viewport with horizontally reachable tabs', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await mockMatchPage(page);
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.getByRole('tab', { name: 'Predictions' }).click();
  await expect(page.getByRole('tab', { name: 'Predictions' })).toHaveAttribute('aria-selected', 'true');
});

test('fan can open a player profile from the squads tab and close it with Escape', async ({ page }) => {
  await mockMatchPage(page);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Squads' }).click();
  await page.getByRole('button', { name: 'Arjun Rao profile' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('prediction run bucket controls select one accessible option at a time', async ({ page }) => {
  await authenticateFan(page);
  await mockMatchPage(page);
  await page.route('**/api/matches/demo/leaderboard', (route) => route.fulfill({ json: { cycle: 17, leaderboard: [] } }));
  await page.route('**/api/matches/demo/team-votes', (route) => route.fulfill({ json: {
    cycle: 17, result: null, outcome: { A: 0, B: 0, total: 0, percentA: 0, percentB: 0 },
    favorite: { A: 0, B: 0, total: 0, percentA: 0, percentB: 0 }, myVotes: {}, winnerPoints: 0,
  } }));
  await page.goto('/');
  await page.getByRole('tab', { name: 'Predictions' }).click();
  const buckets = page.getByRole('group', { name: 'Runs bucket' });
  await buckets.getByRole('button', { name: /0-5/ }).click();
  await expect(buckets.getByRole('button', { name: /0-5/ })).toHaveAttribute('aria-pressed', 'true');
  await buckets.getByRole('button', { name: /11\+/ }).click();
  await expect(buckets.getByRole('button', { name: /11\+/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(buckets.getByRole('button', { name: /0-5/ })).toHaveAttribute('aria-pressed', 'false');
});
