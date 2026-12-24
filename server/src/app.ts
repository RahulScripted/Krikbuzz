import express from 'express';
import type { Config } from './config.js';
import type { Db } from './db/pool.js';
import { optionalAuth } from './auth/middleware.js';
import { errorHandler, notFoundHandler } from './lib/http.js';
import { authRoutes } from './routes/auth.js';
import { matchRoutes } from './routes/matches.js';
import type { MatchService } from './match/service.js';
import type { Simulator } from './match/simulator.js';
import type { SocialService } from './social/service.js';

function corsMiddleware(rawOrigin?: string): express.RequestHandler {
  if (!rawOrigin) return (_req, _res, next) => next();
  const allowed = rawOrigin
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowAll = allowed.includes('*');
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (allowAll) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    } else if (origin && allowed.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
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
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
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
}

export function createApp({ config, db, matches, simulators, social }: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render sits behind a proxy; needed for real client IPs
  app.use(securityHeaders(config.APP_ENV === 'prod'));
  app.use(express.json({ limit: '16kb' }));
  app.use(corsMiddleware(config.CORS_ORIGIN));
  app.use(optionalAuth(config.JWT_SECRET));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authNoStore(), authRoutes(db, config.JWT_SECRET));
  app.use('/api/matches', matchRoutes(matches, simulators, social));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
