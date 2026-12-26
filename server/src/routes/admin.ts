import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireRole } from '../auth/middleware.js';
import { decryptAuthPayload, encryptAuthPayload, isEncryptedBody } from '../auth/crypto.js';
import { checkPassword, signToken, type AuthUser } from '../auth/tokens.js';
import type { Db } from '../db/pool.js';
import { badRequest, HttpError, parseBody } from '../lib/http.js';
import type { MatchService } from '../match/service.js';
import type { Simulator } from '../match/simulator.js';

const adminKey = () => {
  const key = process.env.ADMIN_PAYLOAD_KEY?.trim();
  if (!key) throw new HttpError(503, 'encryption_not_configured', 'Admin encryption key is not configured.');
  return key;
};

const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1),
  password: z.string().min(1).max(200),
});

const blockSchema = z.object({
  blocked: z.boolean(),
  reason: z.string().trim().max(200).optional(),
});

const simSchema = z.object({
  action: z.enum(['start', 'stop', 'reset', 'speed']),
  intervalMs: z.number().int().min(200).max(5000).optional(),
});

export interface AdminRouteDeps {
  db: Db;
  jwtSecret: string;
  matches: MatchService;
  simulators: Map<string, Simulator>;
  getOnlineCount: (matchId: string) => number;
  onUserBlocked?: (userId: string) => void;
  getMetrics: () => {
    uptimeSeconds: number;
    totalRequests: number;
    errorCount: number;
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
  };
}

function sendEncrypted(req: Request, res: Response, data: unknown, status = 200) {
  if (req.header('x-admin-encrypted') === '1' || isEncryptedBody(req.body)) {
    res.status(status).json(encryptAuthPayload(data, adminKey()));
    return;
  }
  res.status(status).json(data);
}

export function adminRoutes(deps: AdminRouteDeps): Router {
  const r = Router();

  // Dedicated encrypted admin login
  r.post('/login', async (req, res) => {
    const raw = decryptAuthPayload(req.body, adminKey());
    const body = parseBody(adminLoginSchema, raw);
    const { rows } = await deps.db.query<{
      id: string;
      email: string;
      name: string;
      role: 'fan' | 'admin';
      password_hash: string;
      blocked: boolean;
    }>('SELECT id, email, name, role, password_hash, blocked FROM users WHERE email = $1', [body.email]);
    const row = rows[0];
    if (!row || !(await checkPassword(body.password, row.password_hash))) {
      throw new HttpError(401, 'invalid_credentials', 'Email or password is wrong');
    }
    if (row.role !== 'admin') {
      throw new HttpError(403, 'forbidden', 'Admin access required.');
    }
    if (row.blocked) {
      throw new HttpError(403, 'account_blocked', 'Your account is blocked.');
    }
    const user: AuthUser = { id: row.id, email: row.email, name: row.name, role: row.role };
    sendEncrypted(req, res, { token: signToken(user, deps.jwtSecret), user });
  });

  // Everything below requires admin role
  r.use(requireRole('admin'));

  r.get('/overview', async (req, res) => {
    const dbStart = performance.now();
    await deps.db.query('SELECT 1');
    const dbLatencyMs = Number((performance.now() - dbStart).toFixed(2));

    const [usersAgg, predsAgg, chatAgg, ballsAgg] = await Promise.all([
      deps.db.query<{ total: number; blocked: number }>(
        'SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE blocked)::int AS blocked FROM users',
      ),
      deps.db.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM predictions'),
      deps.db.query<{ total: number; blocked: number }>(
        `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'blocked')::int AS blocked FROM chat_messages`,
      ),
      deps.db.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM balls'),
    ]);

    const matchId = deps.matches.ids()[0] ?? 'demo';
    const sim = deps.simulators.get(matchId);
    const metrics = deps.getMetrics();
    const memoryMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1));

    sendEncrypted(req, res, {
      onlineNow: deps.getOnlineCount(matchId),
      apiHealth: { status: 'ok', memoryMb, ...metrics },
      dbHealth: { status: 'ok', latencyMs: dbLatencyMs },
      counts: {
        users: usersAgg.rows[0]?.total ?? 0,
        blockedUsers: usersAgg.rows[0]?.blocked ?? 0,
        predictions: predsAgg.rows[0]?.total ?? 0,
        chatMessages: chatAgg.rows[0]?.total ?? 0,
        chatBlocked: chatAgg.rows[0]?.blocked ?? 0,
        balls: ballsAgg.rows[0]?.total ?? 0,
      },
      match: deps.matches.has(matchId) ? deps.matches.summary(matchId) : null,
      simulator: sim ? sim.status() : null,
    });
  });

  r.get('/users', async (req, res) => {
    const { rows } = await deps.db.query<{
      id: string;
      name: string;
      email: string;
      role: 'fan' | 'admin';
      blocked: boolean;
      blocked_reason: string | null;
      created_at: Date;
    }>(
      `SELECT id, name, email, role, blocked, blocked_reason, created_at
       FROM users
       ORDER BY created_at DESC
       LIMIT 200`,
    );
    sendEncrypted(req, res, {
      users: rows.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        blocked: Boolean(u.blocked),
        blockedReason: u.blocked_reason,
        createdAt: u.created_at.toISOString(),
      })),
    });
  });

  r.post('/users/:id/block', async (req, res) => {
    const targetId = String(req.params.id);
    if (targetId === req.user!.id) {
      throw badRequest('You cannot block your own admin account.');
    }
    const raw = decryptAuthPayload(req.body, adminKey());
    const body = parseBody(blockSchema, raw);
    const { rows } = await deps.db.query<{ id: string; blocked: boolean; blocked_reason: string | null }>(
      `UPDATE users
       SET blocked = $2, blocked_reason = $3
       WHERE id = $1
       RETURNING id, blocked, blocked_reason`,
      [targetId, body.blocked, body.blocked ? body.reason || 'Blocked by administrator' : null],
    );
    if (!rows[0]) throw new HttpError(404, 'not_found', 'User not found.');
    if (body.blocked) {
      await deps.db.query('DELETE FROM chat_messages WHERE user_id = $1', [targetId]);
      deps.onUserBlocked?.(targetId);
    }
    sendEncrypted(req, res, { ok: true, user: rows[0] });
  });

  r.get('/predictions', async (req, res) => {
    const { rows } = await deps.db.query<{
      id: string;
      user_name: string;
      user_email: string;
      innings: number;
      over: number;
      bucket: string;
      points: number | null;
      created_at: Date;
    }>(
      `SELECT p.id, u.name AS user_name, u.email AS user_email, p.innings, p.over, p.bucket, p.points, p.created_at
       FROM predictions p JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC
       LIMIT 100`,
    );
    sendEncrypted(req, res, {
      predictions: rows.map((p) => ({
        id: p.id,
        userName: p.user_name,
        userEmail: p.user_email,
        innings: p.innings,
        over: p.over,
        bucket: p.bucket,
        points: p.points,
        createdAt: p.created_at.toISOString(),
      })),
    });
  });

  r.get('/chat', async (req, res) => {
    const { rows } = await deps.db.query<{
      id: string;
      user_id: string;
      user_name: string;
      text: string;
      status: string;
      reason: string | null;
      created_at: Date;
    }>(
      `SELECT c.id, c.user_id, u.name AS user_name, c.text, c.status, c.reason, c.created_at
       FROM chat_messages c JOIN users u ON u.id = c.user_id
       ORDER BY c.id DESC
       LIMIT 100`,
    );
    sendEncrypted(req, res, {
      messages: rows.map((m) => ({
        id: Number(m.id),
        userId: m.user_id,
        userName: m.user_name,
        text: m.text,
        status: m.status,
        reason: m.reason,
        createdAt: m.created_at.toISOString(),
      })),
    });
  });

  r.post('/chat/:id/delete', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw badRequest('Invalid message id.');
    await deps.db.query(`UPDATE chat_messages SET status = 'blocked', reason = 'removed_by_admin' WHERE id = $1`, [id]);
    sendEncrypted(req, res, { ok: true, id });
  });

  r.post('/simulate', async (req, res) => {
    const matchId = deps.matches.ids()[0] ?? 'demo';
    const sim = deps.simulators.get(matchId);
    if (!sim) throw badRequest('No simulator configured.');
    const raw = decryptAuthPayload(req.body, adminKey());
    const body = parseBody(simSchema, raw);
    switch (body.action) {
      case 'start': await sim.start(); break;
      case 'stop': await sim.stop(); break;
      case 'reset': await sim.reset(); break;
      case 'speed':
        if (body.intervalMs === undefined) throw badRequest('intervalMs required');
        sim.setInterval(body.intervalMs);
        break;
    }
    sendEncrypted(req, res, { ok: true, simulator: sim.status(), match: deps.matches.summary(matchId) });
  });

  return r;
}
