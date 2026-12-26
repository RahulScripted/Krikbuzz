import http from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { runMigrations } from './db/migrate.js';
import { createPool } from './db/pool.js';
import { DEMO_MATCH, seed } from './db/seed.js';
import { createBus, RedisBus } from './lib/redis-bus.js';
import { MatchService } from './match/service.js';
import { Simulator } from './match/simulator.js';
import { seedTournament } from './match/tournament.js';
import { SocialService } from './social/service.js';
import { GeminiAssistant } from './social/gemini.js';
import { WsHub } from './ws/hub.js';

async function main() {
  const config = loadConfig();
  const db = createPool(config);

  const applied = await runMigrations(db, config.DB_SCHEMA);
  if (applied.length) console.log(`[db] applied migrations: ${applied.join(', ')}`);
  await seed(db, config);
  await seedTournament(db);
  await db.query(
    `UPDATE matches SET team_a = f.team_a, team_b = f.team_b
     FROM tournament_fixtures f
     WHERE matches.id = $1 AND f.status = 'live' AND f.team_a IS NOT NULL AND f.team_b IS NOT NULL`,
    [DEMO_MATCH.id],
  );

  const bus = await createBus(config.REDIS_URL);
  if (config.REDIS_URL) console.log('[redis] shared event fan-out enabled');
  const matches = new MatchService(db, bus, config.KEEP_CYCLES);
  await matches.load(DEMO_MATCH.id);

  const simulators = new Map<string, Simulator>();
  const sim = new Simulator(matches, DEMO_MATCH.id, config.SIM_INTERVAL_MS);
  simulators.set(DEMO_MATCH.id, sim);

  const social = new SocialService(
    db,
    matches,
    bus,
    new GeminiAssistant(config.GEMINI_API_KEY, config.GEMINI_MODEL, config.GROQ_API_KEY),
  );
  let hub: WsHub;
  const app = createApp({
    config,
    db,
    matches,
    simulators,
    social,
    getOnlineCount: (matchId) => hub?.count(matchId) ?? 0,
    onUserBlocked: (userId) => {
      for (const id of matches.ids()) bus.emit('chatRemoved', { matchId: id, userId });
    },
  });
  const server = http.createServer(app);
  hub = new WsHub(matches, bus);
  hub.attach(server);
  await new Promise<void>((resolve) => server.listen(config.PORT, resolve));
  console.log(`[server] ${config.APP_ENV} listening on http://localhost:${config.PORT}`);

  if (config.SIM_ENABLED) {
    await sim.start();
    console.log(`[simulator] ${DEMO_MATCH.id}: one delivery every ${config.SIM_INTERVAL_MS} ms`);
    console.log(`[ai] Gemini ${config.GEMINI_API_KEY ? 'enabled' : 'off'}, Groq ${config.GROQ_API_KEY ? 'enabled' : 'off'} (${config.GEMINI_MODEL}); local fallbacks are always on`);
  }

  let closing = false;
  const shutdown = async (signal: string) => {
    if (closing) return;
    closing = true;
    console.log(`[server] ${signal}: shutting down`);
    await sim.halt().catch(() => {});
    hub.close(); // fans reconnect to the next instance with their last seq
    server.close();
    if (bus instanceof RedisBus) await bus.close().catch(() => {});
    await db.end().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

// A managed Postgres pooler can reset an idle socket. That is not a reason to stop the
// match feed, so log it and keep serving. Other faults still stop the process.
const DROPPED_SOCKET = new Set(['ECONNRESET', 'EPIPE', 'ETIMEDOUT', 'ECONNREFUSED']);
process.on('uncaughtException', (error: NodeJS.ErrnoException) => {
  if (error.code && DROPPED_SOCKET.has(error.code)) {
    console.error(`[server] dropped connection (${error.code}), still running`);
    return;
  }
  console.error('[server] uncaught exception:', error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error');
  process.exit(1);
});

main().catch((err) => {
  console.error('[server] failed to start:', err instanceof Error ? err.message : 'unknown error');
  process.exit(1);
});
