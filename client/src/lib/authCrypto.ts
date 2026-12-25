function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importAuthKey(): Promise<CryptoKey> {
  const secret = (import.meta.env.VITE_AUTH_PAYLOAD_KEY as string | undefined)?.trim();
  if (!secret) throw new Error('VITE_AUTH_PAYLOAD_KEY is not configured.');
  const enc = new TextEncoder();
  const keyHash = await crypto.subtle.digest('SHA-256', enc.encode(secret));
  return crypto.subtle.importKey('raw', keyHash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

/**
 * Encrypts an auth request payload with AES-256-GCM using the shared key
 * configured via VITE_AUTH_PAYLOAD_KEY (matching server AUTH_PAYLOAD_KEY).
 * Returns `{ payload: "<iv>.<tag>.<ciphertext>" }`.
 */
export async function encryptAuthPayload(data: Record<string, unknown>): Promise<{ payload: string }> {
  const enc = new TextEncoder();
  const key = await importAuthKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plainBytes = enc.encode(JSON.stringify(data));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBytes));
  // Web Crypto appends the 16-byte GCM authentication tag at the end of the ciphertext.
  const tag = encrypted.slice(encrypted.length - 16);
  const ciphertext = encrypted.slice(0, encrypted.length - 16);
  return {
    payload: `${toBase64(iv)}.${toBase64(tag)}.${toBase64(ciphertext)}`,
  };
}

/**
 * Decrypts `{ payload: "<iv>.<tag>.<ciphertext>" }` responses when returned by the server.
 * Falls back to returning plain JSON objects unchanged.
 */
export async function decryptAuthPayload<T>(body: unknown): Promise<T> {
  if (!body || typeof body !== 'object' || !('payload' in body)) return body as T;
  const encoded = (body as { payload?: unknown }).payload;
  if (typeof encoded !== 'string') return body as T;

  const [ivB64, tagB64, dataB64] = encoded.split('.');
  const iv = fromBase64(ivB64);
  const tag = fromBase64(tagB64);
  const ciphertext = fromBase64(dataB64);
  const combined = new Uint8Array(new ArrayBuffer(ciphertext.length + tag.length));
  combined.set(ciphertext, 0);
  combined.set(tag, ciphertext.length);

  const key = await importAuthKey();
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, combined);
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
