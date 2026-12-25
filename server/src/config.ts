import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

// .env.local / .env live in server/; from src/ or dist/ that is one level up.
const here = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(here, '..');
dotenv.config({ path: path.resolve(serverRoot, '.env.local'), quiet: true });
dotenv.config({ path: path.resolve(serverRoot, '.env'), quiet: true });

const bool = (fallback: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? fallback : ['1', 'true', 'yes'].includes(v.toLowerCase())));

const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined));

const schema = z.object({
  APP_ENV: z.enum(['dev', 'test', 'prod']).default('dev'),
  PORT: z.coerce.number().int().positive().default(8080),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DB_SCHEMA: z.string().regex(/^[a-z_][a-z0-9_]*$/).default('public'),
  DB_SSL: bool(true),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  ADMIN_EMAIL: optional,
  ADMIN_PASSWORD: optional,
  REDIS_URL: optional,
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-flash-latest'),
  GROQ_API_KEY: optional,
  // Comma-separated allowed browser origins when client is deployed separately (or "*").
  CORS_ORIGIN: optional,
  SIM_ENABLED: bool(true),
  SIM_INTERVAL_MS: z.coerce.number().int().min(200).max(5000).default(5000),
  SIM_OVERS: z.coerce.number().int().min(1).max(50).default(20),
  // Keep this many match cycles of balls, chat and commentary; older ones are pruned.
  KEEP_CYCLES: z.coerce.number().int().min(1).default(3),
});

export type Config = z.infer<typeof schema>;

export function loadConfig(overrides: Record<string, string | undefined> = {}): Config {
  const parsed = schema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid configuration: ${issues}`);
  }
  return parsed.data;
}
