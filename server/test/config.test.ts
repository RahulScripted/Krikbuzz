import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const required = {
  DATABASE_URL: 'postgresql://localhost/krikbuzz',
  JWT_SECRET: 'a-test-secret-with-more-than-thirty-two-characters',
};

describe('server configuration', () => {
  it('uses a 5000 ms simulator default', () => {
    const config = loadConfig({ ...required, SIM_INTERVAL_MS: undefined });
    expect(config.SIM_INTERVAL_MS).toBe(5000);
  });

  it('accepts the requested simulator pace and rejects invalid bounds', () => {
    expect(loadConfig({ ...required, SIM_INTERVAL_MS: '5000' }).SIM_INTERVAL_MS).toBe(5000);
    expect(() => loadConfig({ ...required, SIM_INTERVAL_MS: '199' })).toThrow(/SIM_INTERVAL_MS/);
    expect(() => loadConfig({ ...required, SIM_INTERVAL_MS: '5001' })).toThrow(/SIM_INTERVAL_MS/);
  });

  it('rejects a short JWT secret and invalid database schema name', () => {
    expect(() => loadConfig({ ...required, JWT_SECRET: 'too-short' })).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ ...required, DB_SCHEMA: 'bad-name' })).toThrow(/DB_SCHEMA/);
  });
});
