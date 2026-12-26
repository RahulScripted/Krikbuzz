import { afterEach, describe, expect, it, vi } from 'vitest';
import { issueResetOtp, peekResetTokenUserId, signResetToken, verifyResetOtp, verifyResetToken } from '../src/auth/resetTokens.js';

const SECRET = 'test-jwt-secret-for-unit-tests';

describe('resetTokens', () => {
  it('signs and verifies a valid one-time reset token', () => {
    const token = signResetToken('user-123', 'hash-v1', SECRET);
    expect(peekResetTokenUserId(token)).toBe('user-123');
    expect(verifyResetToken(token, 'hash-v1', SECRET)).toEqual({ userId: 'user-123' });
  });

  it('invalidates the token automatically once the password hash changes', () => {
    const token = signResetToken('user-123', 'hash-v1', SECRET);
    expect(verifyResetToken(token, 'hash-v2', SECRET)).toBeNull();
  });

  it('rejects tampered tokens and wrong secrets', () => {
    const token = signResetToken('user-123', 'hash-v1', SECRET);
    expect(verifyResetToken(`${token}x`, 'hash-v1', SECRET)).toBeNull();
    expect(verifyResetToken(token, 'hash-v1', 'wrong-secret')).toBeNull();
    expect(verifyResetToken('not-a-token', 'hash-v1', SECRET)).toBeNull();
  });

  it('issues and consumes a single-use 6-digit OTP', () => {
    const otp = issueResetOtp('fan@example.com', SECRET);
    expect(otp).toMatch(/^\d{6}$/);
    expect(verifyResetOtp('fan@example.com', '000000' === otp ? '111111' : '000000', SECRET)).toBe(false);
    expect(verifyResetOtp('fan@example.com', otp, SECRET)).toBe(true);
    // Second use must fail (single-use)
    expect(verifyResetOtp('fan@example.com', otp, SECRET)).toBe(false);
  });

  it('expires the 6-digit OTP after 1 minute', () => {
    vi.useFakeTimers();
    const otp = issueResetOtp('expire@example.com', SECRET);
    vi.advanceTimersByTime(61 * 1000);
    expect(verifyResetOtp('expire@example.com', otp, SECRET)).toBe(false);
    vi.useRealTimers();
  });
});
