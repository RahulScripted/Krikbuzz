import crypto from 'node:crypto';
import zlib from 'node:zlib';
import express from 'express';
import type { Config } from './config.js';
import type { Db } from './db/pool.js';
import { optionalAuth } from './auth/middleware.js';
import { errorHandler, notFoundHandler } from './lib/http.js';
import { adminRoutes } from './routes/admin.js';
import { assistantRoutes } from './routes/assistant.js';
import { authRoutes } from './routes/auth.js';
import { matchRoutes } from './routes/matches.js';
import type { MatchService } from './match/service.js';
import type { Simulator } from './match/simulator.js';
import { getFixtureDetails, getPastTournaments, getTournamentSnapshot } from './match/tournament.js';
import type { SocialService } from './social/service.js';

const LATENCY_WINDOW = 500;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 240;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

function compressionMiddleware(): express.RequestHandler {
  return (req, res, next) => {
    const accept = String(req.headers['accept-encoding'] ?? '');
    const useBr = /\bbr\b/i.test(accept);
    const useGzip = !useBr && /\bgzip\b/i.test(accept);
    if (!useBr && !useGzip) return next();

    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const payload = Buffer.from(JSON.stringify(body), 'utf8');
      if (payload.length < 1024 || res.headersSent) {
        return origJson(body);
      }
      const encoded = useBr ? zlib.brotliCompressSync(payload) : zlib.gzipSync(payload);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', useBr ? 'br' : 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      return res.send(encoded);
    }) as typeof res.json;
    next();
  };
}

function apiRateLimiter(): express.RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req, res, next) => {
    if (req.path === '/api/health' || req.path === '/api/metrics') return next();
    const now = Date.now();
    const ip = req.ip || 'unknown';
    const entry = hits.get(ip);
    if (!entry || entry.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
      return next();
    }
    entry.count += 1;
    if (entry.count > RATE_MAX_REQUESTS) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({ error: 'rate_limited', message: 'Too many requests. Please slow down.' });
      return;
    }
    next();
  };
}

function corsMiddleware(rawOrigin?: string): express.RequestHandler {
  if (!rawOrigin) return (_req, _res, next) => next();
  const allowed = rawOrigin
    .split(',')
    .map((s) => s.trim())
    .filter((s) => Boolean(s) && s !== '*');
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowed.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Admin-Encrypted,X-Request-Id');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}

function securityHeaders(isProd: boolean): express.RequestHandler {
  return (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    if (isProd) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  };
}

function authNoStore(): express.RequestHandler {
  return (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  };
}

export interface AppDeps {
  config: Config;
  db: Db;
  matches: MatchService;
  simulators: Map<string, Simulator>;
  social: SocialService;
  getOnlineCount?: (matchId: string) => number;
  onUserBlocked?: (userId: string) => void;
}

export function createApp({ config, db, matches, simulators, social, getOnlineCount, onUserBlocked }: AppDeps) {
  const app = express();
  const latencies: number[] = [];
  let totalRequests = 0;
  let errorCount = 0;
  const startedAt = Date.now();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render sits behind a proxy; needed for real client IPs
  app.use((req, res, next) => {
    const correlationId = String(req.header('x-request-id') || crypto.randomUUID());
    res.setHeader('X-Request-Id', correlationId);
    const start = performance.now();
    res.on('finish', () => {
      const durationMs = performance.now() - start;
      totalRequests += 1;
      if (res.statusCode >= 500) errorCount += 1;
      latencies.push(durationMs);
      if (latencies.length > LATENCY_WINDOW) latencies.shift();
      if (config.APP_ENV !== 'test' && res.statusCode >= 500) {
        console.log(JSON.stringify({
          ts: new Date().toISOString(),
          level: 'error',
          correlationId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Number(durationMs.toFixed(2)),
        }));
      }
    });
    next();
  });
  app.use(securityHeaders(config.APP_ENV === 'prod'));
  app.use(compressionMiddleware());
  app.use(express.json({ limit: '16kb' }));
  app.use(corsMiddleware(config.CORS_ORIGIN));
  app.use(apiRateLimiter());
  app.use(optionalAuth(config.JWT_SECRET));

  const getMetrics = () => {
    const sorted = [...latencies].sort((a, b) => a - b);
    return {
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      totalRequests,
      errorCount,
      p50Ms: percentile(sorted, 50),
      p95Ms: percentile(sorted, 95),
      p99Ms: percentile(sorted, 99),
    };
  };

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.get('/api/metrics', (_req, res) => {
    res.json(getMetrics());
  });
  let tournamentCache: { data: unknown; expiresAt: number } | null = null;
  let pastCache: { data: unknown; expiresAt: number } | null = null;

  app.get('/api/tournament', async (_req, res) => {
    const now = Date.now();
    if (!tournamentCache || now >= tournamentCache.expiresAt) {
      tournamentCache = { data: await getTournamentSnapshot(db), expiresAt: now + 2_000 };
    }
    res.setHeader('Cache-Control', 'public, max-age=2');
    res.json(tournamentCache.data);
  });

  app.get('/api/tournament/past', async (_req, res) => {
    const now = Date.now();
    if (!pastCache || now >= pastCache.expiresAt) {
      pastCache = { data: await getPastTournaments(db), expiresAt: now + 10_000 };
    }
    res.setHeader('Cache-Control', 'public, max-age=10');
    res.json(pastCache.data);
  });

  app.get('/api/tournament/fixtures/:id/details', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: 'bad_request', message: 'Invalid fixture id.' });
      return;
    }
    const details = await getFixtureDetails(db, id);
    if (!details) {
      res.status(404).json({ error: 'not_found', message: 'Fixture not found.' });
      return;
    }
    res.json(details);
  });
  app.use('/api/auth', authNoStore(), authRoutes(db, config.JWT_SECRET));
  app.use('/api/admin', authNoStore(), adminRoutes({
    db,
    jwtSecret: config.JWT_SECRET,
    matches,
    simulators,
    getOnlineCount: getOnlineCount ?? (() => 0),
    onUserBlocked,
    getMetrics,
  }));
  app.use('/api/matches', matchRoutes(matches, simulators, social));
  app.use('/api/assistant', assistantRoutes(social));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
