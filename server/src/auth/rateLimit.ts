import type { NextFunction, Request, Response } from 'express';
import { createClient } from 'redis';

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 20;

const localBuckets = new Map<string, { count: number; resetAt: number }>();

interface MinimalRedis {
  incr: (key: string) => Promise<number>;
  pExpire: (key: string, ms: number) => Promise<number>;
  pTTL: (key: string) => Promise<number>;
}

let redisClient: MinimalRedis | null = null;
let redisReady = false;
let initAttempted = false;

function getRedisClient(): MinimalRedis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;
  if (!initAttempted) {
    initAttempted = true;
    const client = createClient({ url });
    client.on('error', () => {
      redisReady = false;
    });
    client.on('ready', () => {
      redisReady = true;
    });
    void client.connect().catch(() => {
      redisReady = false;
    });
    redisClient = client as unknown as MinimalRedis;
  }
  return redisReady && redisClient ? redisClient : null;
}

function checkLocal(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (localBuckets.size > 10_000) {
    for (const [k, v] of localBuckets) if (v.resetAt <= now) localBuckets.delete(k);
  }
  let bucket = localBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + AUTH_WINDOW_MS };
    localBuckets.set(key, bucket);
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= AUTH_MAX_ATTEMPTS,
    retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

/**
 * Shared Redis-backed auth rate limiter (20 attempts / 15 min per IP + route).
 * Automatically falls back to an in-memory map when REDIS_URL is not configured
 * or temporarily unreachable.
 */
export function limitAuthAttempts(req: Request, res: Response, next: NextFunction) {
  const key = `auth-rl:${req.ip ?? 'unknown'}:${req.path}`;
  const client = getRedisClient();

  if (!client) {
    const result = checkLocal(key);
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      res.status(429).json({ error: { code: 'too_many_attempts', message: 'Too many attempts. Try again later.' } });
      return;
    }
    next();
    return;
  }

  void (async () => {
    try {
      const count = await client.incr(key);
      if (count === 1) await client.pExpire(key, AUTH_WINDOW_MS);
      if (count > AUTH_MAX_ATTEMPTS) {
        const ttlMs = await client.pTTL(key);
        res.setHeader('Retry-After', String(Math.max(1, Math.ceil(ttlMs / 1000))));
        res.status(429).json({ error: { code: 'too_many_attempts', message: 'Too many attempts. Try again later.' } });
        return;
      }
      next();
    } catch {
      const result = checkLocal(key);
      if (!result.allowed) {
        res.setHeader('Retry-After', String(result.retryAfterSec));
        res.status(429).json({ error: { code: 'too_many_attempts', message: 'Too many attempts. Try again later.' } });
        return;
      }
      next();
    }
  })();
}
