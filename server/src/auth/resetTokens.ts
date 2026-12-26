import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

const RESET_TTL_MS = 15 * 60 * 1000;
const OTP_TTL_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

const otpStore = new Map<string, { hash: string; expiresAt: number; attempts: number }>();

function hashOtp(email: string, otp: string, secret: string): string {
  return createHmac('sha256', secret).update(`${email.toLowerCase().trim()}:${otp.trim()}`).digest('hex');
}

/** Generates a 6-digit OTP, stores its HMAC hash for 10 min, and returns the plain code to email. */
export function issueResetOtp(email: string, secret: string): string {
  const otp = String(randomInt(100000, 1000000));
  const key = email.toLowerCase().trim();
  otpStore.set(key, {
    hash: hashOtp(key, otp, secret),
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
  });
  return otp;
}

/** Verifies and consumes a single-use 6-digit OTP for the given email. */
export function verifyResetOtp(email: string, otp: string, secret: string): boolean {
  const key = email.toLowerCase().trim();
  const entry = otpStore.get(key);
  if (!entry) return false;
  if (entry.expiresAt < Date.now()) {
    otpStore.delete(key);
    return false;
  }
  entry.attempts += 1;
  if (entry.attempts > OTP_MAX_ATTEMPTS) {
    otpStore.delete(key);
    return false;
  }
  const actual = Buffer.from(hashOtp(key, otp, secret), 'hex');
  const expected = Buffer.from(entry.hash, 'hex');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
  otpStore.delete(key);
  return true;
}

/**
 * Stateless, one-time-use password reset token bound to the user's current password hash.
 * Once the password changes, any previously issued reset token immediately becomes invalid.
 */
export function signResetToken(userId: string, passwordHash: string, jwtSecret: string): string {
  const exp = Date.now() + RESET_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString('base64url');
  const sig = createHmac('sha256', `${jwtSecret}:${passwordHash}`).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyResetToken(
  token: string,
  passwordHash: string,
  jwtSecret: string,
): { userId: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = createHmac('sha256', `${jwtSecret}:${passwordHash}`).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { uid?: string; exp?: number };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) return null;
    return { userId: parsed.uid };
  } catch {
    return null;
  }
}

/** Extract userId without trusting signature, so the server can look up password_hash to verify. */
export function peekResetTokenUserId(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    const parsed = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as { uid?: string; exp?: number };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}
