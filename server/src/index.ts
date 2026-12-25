import http from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { runMigrations } from './db/migrate.js';
import { createPool } from './db/pool.js';
import { DEMO_MATCH, seed } from './db/seed.js';
import { createBus, RedisBus } from './lib/redis-bus.js';
import { MatchService } from './match/service.js';
import { Simulator } from './match/simulator.js';
import { SocialService } from './social/service.js';
import { GeminiAssistant } from './social/gemini.js';
import { WsHub } from './ws/hub.js';

async function main() {
  const config = loadConfig();
  const db = createPool(config);

  const applied = await runMigrations(db, config.DB_SCHEMA);
  if (applied.length) console.log(`[db] applied migrations: ${applied.join(', ')}`);
  await seed(db, config);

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
  const app = createApp({ config, db, matches, simulators, social });
  const server = http.createServer(app);
  const hub = new WsHub(matches, bus);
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
  console.error('[server] uncaught exception:', error);
  process.exit(1);
});

main().catch((err) => {
  console.error('[server] failed to start:', err instanceof Error ? err.message : err);
  process.exit(1);
});
