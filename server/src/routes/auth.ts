import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { Db } from '../db/pool.js';
import { requireAuth } from '../auth/middleware.js';
import { checkPassword, hashPassword, signToken, type AuthUser } from '../auth/tokens.js';
import { conflict, HttpError, parseBody } from '../lib/http.js';

const signupSchema = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase().trim()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50)
    .regex(/^[\p{L}\p{M}\p{N} .'-]+$/u, 'Name may contain letters, numbers, spaces, apostrophes, periods, and hyphens'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1),
  password: z.string().min(1).max(200),
});

const authAttempts = new Map<string, { count: number; resetAt: number }>();
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 20;

function limitAuthAttempts(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  if (authAttempts.size > 10_000) {
    for (const [key, value] of authAttempts) if (value.resetAt <= now) authAttempts.delete(key);
  }
  const key = `${req.ip ?? 'unknown'}:${req.path}`;
  let bucket = authAttempts.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + AUTH_WINDOW_MS };
    authAttempts.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > AUTH_MAX_ATTEMPTS) {
    res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
    res.status(429).json({ error: { code: 'too_many_attempts', message: 'Too many attempts. Try again later.' } });
    return;
  }
  next();
}

type UserRow = { id: string; email: string; name: string; role: 'fan' | 'admin'; password_hash: string };

const publicUser = (u: Omit<UserRow, 'password_hash'>): AuthUser => ({ id: u.id, email: u.email, name: u.name, role: u.role });

export function authRoutes(db: Db, jwtSecret: string): Router {
  const r = Router();

  r.post('/signup', limitAuthAttempts, async (req, res) => {
    const body = parseBody(signupSchema, req.body);
    const hash = await hashPassword(body.password);
    try {
      // Role is always 'fan' here: admins are only created by the server's seed.
      const { rows } = await db.query<UserRow>(
        `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, 'fan')
         RETURNING id, email, name, role`,
        [body.email, hash, body.name],
      );
      const user = publicUser(rows[0]);
      res.status(201).json({ token: signToken(user, jwtSecret), user });
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw conflict('email_taken', 'An account with this email already exists');
      throw err;
    }
  });

  r.post('/login', limitAuthAttempts, async (req, res) => {
    const body = parseBody(loginSchema, req.body);
    const { rows } = await db.query<UserRow>(
      'SELECT id, email, name, role, password_hash FROM users WHERE email = $1',
      [body.email],
    );
    const row = rows[0];
    // Same message for unknown email and wrong password, so emails can't be probed.
    if (!row || !(await checkPassword(body.password, row.password_hash))) {
      throw new HttpError(401, 'invalid_credentials', 'Email or password is wrong');
    }
    const user = publicUser(row);
    res.json({ token: signToken(user, jwtSecret), user });
  });

  r.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  return r;
}
