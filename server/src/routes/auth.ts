import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { Db } from '../db/pool.js';
import { requireAuth } from '../auth/middleware.js';
import { checkPassword, hashPassword, signToken, type AuthUser } from '../auth/tokens.js';
import { decryptAuthPayload, encryptAuthPayload, isEncryptedBody } from '../auth/crypto.js';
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

const profileSchema = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase().trim()),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50)
    .regex(/^[\p{L}\p{M}\p{N} .'-]+$/u, 'Name may contain letters, numbers, spaces, apostrophes, periods, and hyphens'),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(200),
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

type UserRow = {
  id: string;
  email: string;
  name: string;
  role: 'fan' | 'admin';
  password_hash: string;
  blocked?: boolean;
  blocked_reason?: string | null;
};

const publicUser = (u: Omit<UserRow, 'password_hash'>): AuthUser => ({ id: u.id, email: u.email, name: u.name, role: u.role });

export function authRoutes(db: Db, jwtSecret: string): Router {
  const r = Router();

  r.post('/signup', limitAuthAttempts, async (req, res) => {
    const encrypted = isEncryptedBody(req.body);
    const raw = decryptAuthPayload(req.body, process.env.AUTH_PAYLOAD_KEY);
    const body = parseBody(signupSchema, raw);
    const configuredAdminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
    if (configuredAdminEmail && body.email === configuredAdminEmail) {
      throw new HttpError(403, 'admin_signup_blocked', 'Signup failed. Only login is available for this account.');
    }
    const existingAdmin = await db.query<{ role: string }>(
      'SELECT role FROM users WHERE email = $1',
      [body.email],
    );
    if (existingAdmin.rows[0]?.role === 'admin') {
      throw new HttpError(403, 'admin_signup_blocked', 'Signup failed. Only login is available for this account.');
    }
    const hash = await hashPassword(body.password);
    try {
      // Role is always 'fan' here: admins are only created by the server's seed.
      const { rows } = await db.query<UserRow>(
        `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, 'fan')
         RETURNING id, email, name, role`,
        [body.email, hash, body.name],
      );
      const user = publicUser(rows[0]);
      const responseBody = { token: signToken(user, jwtSecret), user };
      res.status(201).json(encrypted ? encryptAuthPayload(responseBody, process.env.AUTH_PAYLOAD_KEY) : responseBody);
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw conflict('email_taken', 'An account with this email already exists');
      throw err;
    }
  });

  r.post('/login', limitAuthAttempts, async (req, res) => {
    const encrypted = isEncryptedBody(req.body);
    const raw = decryptAuthPayload(req.body, process.env.AUTH_PAYLOAD_KEY);
    const body = parseBody(loginSchema, raw);
    const { rows } = await db.query<UserRow>(
      'SELECT id, email, name, role, password_hash, blocked, blocked_reason FROM users WHERE email = $1',
      [body.email],
    );
    const row = rows[0];
    // Same message for unknown email and wrong password, so emails can't be probed.
    if (!row || !(await checkPassword(body.password, row.password_hash))) {
      throw new HttpError(401, 'invalid_credentials', 'Email or password is wrong');
    }
    if (row.blocked) {
      throw new HttpError(
        403,
        'account_blocked',
        row.blocked_reason
          ? `Your account has been blocked: ${row.blocked_reason}`
          : 'Your account has been blocked by an administrator.',
      );
    }
    const user = publicUser(row);
    const responseBody = { token: signToken(user, jwtSecret), user };
    res.json(encrypted ? encryptAuthPayload(responseBody, process.env.AUTH_PAYLOAD_KEY) : responseBody);
  });

  r.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  r.post('/logout', requireAuth, (_req, res) => {
    res.json({ ok: true });
  });

  r.post('/admin-security-check', requireAuth, limitAuthAttempts, (req, res) => {
    if (req.user?.role !== 'admin') {
      throw new HttpError(403, 'forbidden', 'Admin access required.');
    }
    const schema = z.object({ birthday: z.string().trim().min(1) });
    const { birthday } = parseBody(schema, req.body);
    const expected = process.env.ADMIN_BIRTHDAY?.trim();
    if (!expected) {
      throw new HttpError(503, 'security_not_configured', 'Admin security verification is not configured.');
    }
    if (birthday !== expected) {
      throw new HttpError(403, 'invalid_security_answer', 'Incorrect birthday date. Please try again.');
    }
    res.json({ ok: true });
  });

  /** Change the fan's display name and email. Returns a fresh token for the new claims. */
  r.patch('/profile', requireAuth, limitAuthAttempts, async (req, res) => {
    const body = parseBody(profileSchema, req.body);
    try {
      const { rows } = await db.query<UserRow>(
        `UPDATE users SET name = $2, email = $3 WHERE id = $1
         RETURNING id, email, name, role, password_hash`,
        [req.user!.id, body.name, body.email],
      );
      if (!rows[0]) throw new HttpError(404, 'not_found', 'This account was not found.');
      const user = publicUser(rows[0]);
      res.json({ token: signToken(user, jwtSecret), user });
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw conflict('email_taken', 'An account with this email already exists');
      throw err;
    }
  });

  /** Change the fan's password after checking the current one. */
  r.patch('/password', requireAuth, limitAuthAttempts, async (req, res) => {
    const body = parseBody(passwordSchema, req.body);
    const { rows } = await db.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1',
      [req.user!.id],
    );
    if (!rows[0] || !(await checkPassword(body.currentPassword, rows[0].password_hash))) {
      throw new HttpError(401, 'wrong_password', 'Your current password is wrong.');
    }
    const hash = await hashPassword(body.newPassword);
    await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [req.user!.id, hash]);
    res.json({ ok: true });
  });

  return r;
}
