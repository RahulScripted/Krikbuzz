import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db/pool.js';
import { requireAuth } from '../auth/middleware.js';
import { limitAuthAttempts } from '../auth/rateLimit.js';
import { issueResetOtp, peekResetTokenUserId, verifyResetOtp, verifyResetToken } from '../auth/resetTokens.js';
import { checkPassword, hashPassword, signToken, type AuthUser } from '../auth/tokens.js';
import { decryptAuthPayload, encryptAuthPayload, isEncryptedBody } from '../auth/crypto.js';
import { conflict, HttpError, parseBody } from '../lib/http.js';
import {
  sendEmailUpdatedEmail,
  sendLoginAlertEmail,
  sendPasswordChangedEmail,
  sendPasswordResetOtpEmail,
  sendWelcomeEmail,
} from '../lib/mailer.js';

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(200)
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter (A-Z)')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter (a-z)')
  .regex(/\d/, 'Password must include at least one number (0-9)')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character');

const signupSchema = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase().trim()),
  password: strongPassword,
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
  currentPassword: z.string().max(200).optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword: strongPassword,
});

const forgotPasswordSchema = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase().trim()),
});

const resetPasswordSchema = z.union([
  z.object({
    email: z.email().max(200).transform((e) => e.toLowerCase().trim()),
    otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code'),
    newPassword: strongPassword,
  }),
  z.object({
    token: z.string().min(10),
    newPassword: strongPassword,
  }),
]);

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
      void sendWelcomeEmail(user.email, user.name);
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
    void sendLoginAlertEmail(user.email, user.name);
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

  /** Change the fan's display name and email (requires current password when changing email). */
  r.patch('/profile', requireAuth, limitAuthAttempts, async (req, res) => {
    const encrypted = isEncryptedBody(req.body);
    const raw = encrypted ? decryptAuthPayload(req.body, process.env.AUTH_PAYLOAD_KEY) : req.body;
    const body = parseBody(profileSchema, raw);
    const current = await db.query<UserRow>(
      'SELECT id, email, name, role, password_hash FROM users WHERE id = $1',
      [req.user!.id],
    );
    const existing = current.rows[0];
    if (!existing) throw new HttpError(401, 'session_expired', 'Your sign-in has expired. Log in again to continue.');

    const emailChanged = existing.email.toLowerCase() !== body.email.toLowerCase();
    if (emailChanged) {
      if (!body.currentPassword || !(await checkPassword(body.currentPassword, existing.password_hash))) {
        throw new HttpError(401, 'wrong_password', 'Enter your current password to change your email address.');
      }
    }

    try {
      const { rows } = await db.query<UserRow>(
        `UPDATE users SET name = $2, email = $3 WHERE id = $1
         RETURNING id, email, name, role, password_hash`,
        [req.user!.id, body.name, body.email],
      );
      if (!rows[0]) throw new HttpError(401, 'session_expired', 'Your sign-in has expired. Log in again to continue.');
      const user = publicUser(rows[0]);
      if (emailChanged) {
        void sendEmailUpdatedEmail(existing.email, user.email, user.name);
      }
      const responseBody = { token: signToken(user, jwtSecret), user };
      res.json(encrypted ? encryptAuthPayload(responseBody, process.env.AUTH_PAYLOAD_KEY) : responseBody);
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw conflict('email_taken', 'An account with this email already exists');
      throw err;
    }
  });

  /** Change the fan's password after checking the current one. */
  r.patch('/password', requireAuth, limitAuthAttempts, async (req, res) => {
    const encrypted = isEncryptedBody(req.body);
    const raw = encrypted ? decryptAuthPayload(req.body, process.env.AUTH_PAYLOAD_KEY) : req.body;
    const body = parseBody(passwordSchema, raw);
    const { rows } = await db.query<{ password_hash: string; email: string; name: string }>(
      'SELECT password_hash, email, name FROM users WHERE id = $1',
      [req.user!.id],
    );
    if (!rows[0] || !(await checkPassword(body.currentPassword, rows[0].password_hash))) {
      throw new HttpError(401, 'wrong_password', 'Unable to update password. Please check your details and try again.');
    }
    const hash = await hashPassword(body.newPassword);
    await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [req.user!.id, hash]);
    void sendPasswordChangedEmail(rows[0].email, rows[0].name);
    const responseBody = { ok: true };
    res.json(encrypted ? encryptAuthPayload(responseBody, process.env.AUTH_PAYLOAD_KEY) : responseBody);
  });

  /** Request a 6-digit OTP to reset password (always returns 200 to prevent email enumeration). */
  r.post('/forgot-password', limitAuthAttempts, async (req, res) => {
    const encrypted = isEncryptedBody(req.body);
    const raw = encrypted ? decryptAuthPayload(req.body, process.env.AUTH_PAYLOAD_KEY) : req.body;
    const { email } = parseBody(forgotPasswordSchema, raw);
    const { rows } = await db.query<UserRow>(
      'SELECT id, email, name, role, password_hash FROM users WHERE email = $1',
      [email],
    );
    const user = rows[0];
    if (user) {
      const otp = issueResetOtp(user.email, jwtSecret);
      void sendPasswordResetOtpEmail(user.email, user.name, otp);
    }
    const responseBody = { ok: true, message: 'If an account exists with that email, a 6-digit OTP has been sent.' };
    res.json(encrypted ? encryptAuthPayload(responseBody, process.env.AUTH_PAYLOAD_KEY) : responseBody);
  });

  /** Complete a password reset using a valid 6-digit OTP (or legacy signed token). */
  r.post('/reset-password', limitAuthAttempts, async (req, res) => {
    const encrypted = isEncryptedBody(req.body);
    const raw = encrypted ? decryptAuthPayload(req.body, process.env.AUTH_PAYLOAD_KEY) : req.body;
    const parsed = parseBody(resetPasswordSchema, raw);
    let user: { id: string; email: string; name: string; password_hash: string } | undefined;

    if ('otp' in parsed) {
      const valid = verifyResetOtp(parsed.email, parsed.otp, jwtSecret);
      if (!valid) throw new HttpError(400, 'invalid_otp', 'Invalid or expired OTP code.');
      const { rows } = await db.query<{ id: string; email: string; name: string; password_hash: string }>(
        'SELECT id, email, name, password_hash FROM users WHERE email = $1',
        [parsed.email],
      );
      user = rows[0];
      if (!user) throw new HttpError(400, 'invalid_otp', 'Invalid or expired OTP code.');
    } else {
      const uid = peekResetTokenUserId(parsed.token);
      if (!uid) throw new HttpError(400, 'invalid_token', 'Reset link is invalid or expired.');
      const { rows } = await db.query<{ id: string; email: string; name: string; password_hash: string }>(
        'SELECT id, email, name, password_hash FROM users WHERE id = $1',
        [uid],
      );
      user = rows[0];
      if (!user || !verifyResetToken(parsed.token, user.password_hash, jwtSecret)) {
        throw new HttpError(400, 'invalid_token', 'Reset link is invalid or expired.');
      }
    }

    const hash = await hashPassword(parsed.newPassword);
    await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [user.id, hash]);
    void sendPasswordChangedEmail(user.email, user.name);
    const responseBody = { ok: true, message: 'Password reset successfully. You can now sign in.' };
    res.json(encrypted ? encryptAuthPayload(responseBody, process.env.AUTH_PAYLOAD_KEY) : responseBody);
  });

  return r;
}
