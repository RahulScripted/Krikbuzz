import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { limitAuthAttempts } from '../src/auth/rateLimit.js';

function mockReq(ip: string, path = '/login') {
  return { ip, path } as Request;
}

function mockRes() {
  const headers = new Map<string, string>();
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    setHeader: (k: string, v: string) => {
      headers.set(k.toLowerCase(), v);
    },
    status: (code: number) => {
      statusCode = code;
      return res;
    },
    json: (payload: unknown) => {
      body = payload;
      return res;
    },
  } as unknown as Response;
  return { res, getStatus: () => statusCode, getHeader: (k: string) => headers.get(k.toLowerCase()), getBody: () => body };
}

describe('limitAuthAttempts', () => {
  it('allows up to 20 attempts per IP/path and returns 429 with Retry-After on the 21st', () => {
    const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
    const next = vi.fn();

    for (let i = 0; i < 20; i += 1) {
      const m = mockRes();
      limitAuthAttempts(mockReq(ip), m.res, next);
      expect(m.getStatus()).toBe(200);
    }
    expect(next).toHaveBeenCalledTimes(20);

    const blocked = mockRes();
    limitAuthAttempts(mockReq(ip), blocked.res, next);
    expect(blocked.getStatus()).toBe(429);
    expect(Number(blocked.getHeader('retry-after'))).toBeGreaterThan(0);
    expect(next).toHaveBeenCalledTimes(20);
  });
});
