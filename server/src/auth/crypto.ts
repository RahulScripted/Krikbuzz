import crypto from 'node:crypto';
import { badRequest } from '../lib/http.js';

function deriveKey(secret?: string): Buffer {
  if (!secret) throw new Error('Encryption key is not configured in environment variables.');
  return crypto.createHash('sha256').update(secret).digest();
}

export function isEncryptedBody(body: unknown): boolean {
  return Boolean(body && typeof body === 'object' && 'payload' in body && typeof (body as { payload?: unknown }).payload === 'string');
}

/** Encrypts an object as `{ payload: "<iv>.<tag>.<ciphertext>" }` using AES-256-GCM. */
export function encryptAuthPayload(data: unknown, secret?: string): { payload: string } {
  const key = deriveKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    payload: `${iv.toString('base64')}.${tag.toString('base64')}.${ciphertext.toString('base64')}`,
  };
}

/**
 * Decrypts `{ payload: "<iv>.<tag>.<ciphertext>" }` (AES-256-GCM base64) when present.
 * Falls back to returning plain JSON bodies unchanged so standard API contract tests work.
 */
export function decryptAuthPayload(body: unknown, secret?: string): unknown {
  if (!body || typeof body !== 'object' || !('payload' in body)) return body;
  const encoded = (body as { payload?: unknown }).payload;
  if (typeof encoded !== 'string') throw badRequest('Invalid encrypted auth payload.');

  const parts = encoded.split('.');
  if (parts.length !== 3) throw badRequest('Malformed encrypted auth payload.');

  try {
    const [ivB64, tagB64, dataB64] = parts;
    const key = deriveKey(secret);
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ciphertext = Buffer.from(dataB64, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    return JSON.parse(plain);
  } catch {
    throw badRequest('Could not decrypt auth payload.');
  }
}
