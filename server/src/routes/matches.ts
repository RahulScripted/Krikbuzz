import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../auth/middleware.js';
import { badRequest, notFound, parseBody } from '../lib/http.js';
import type { MatchService } from '../match/service.js';
import type { Simulator } from '../match/simulator.js';
import type { SocialService } from '../social/service.js';

const simulateSchema = z.object({
  action: z.enum(['start', 'stop', 'reset', 'speed']),
  intervalMs: z.number().int().min(200).max(5000).optional(),
});

const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(50),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

const chatSchema = z.object({ text: z.string().trim().min(1, 'Type a message first.').max(280, 'Keep it under 280 characters.') });
const askSchema = z.object({ question: z.string().trim().min(2, 'Ask a question first.').max(200, 'Keep the question under 200 characters.') });
const teamVoteSchema = z.object({ kind: z.enum(['winner', 'favorite']), team: z.enum(['A', 'B']) });

export function matchRoutes(matches: MatchService, simulators: Map<string, Simulator>, social: SocialService): Router {
  const r = Router();

  const known = (id: string) => {
    if (!matches.has(id)) throw notFound('This match is not on the server.');
    return id;
  };

  r.get('/', (_req, res) => {
    res.json({ matches: matches.ids().map((id) => matches.summary(id)) });
  });

  r.get('/:id', (req, res) => {
    res.json(matches.detail(known(String(req.params.id))));
  });

  r.get('/:id/balls', async (req, res) => {
    const id = known(String(req.params.id));
    const raw = req.query.since;
    const since = raw === undefined || raw === '' ? 0 : Number(raw);
    if (!Number.isInteger(since) || since < 0) throw badRequest('since must be a non-negative integer');
    const rawLimit = req.query.limit;
    const rawOffset = req.query.offset;
    const limit = rawLimit === undefined || rawLimit === '' ? undefined : Number(rawLimit);
    const offset = rawOffset === undefined || rawOffset === '' ? 0 : Number(rawOffset);
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > 2000)) {
      throw badRequest('limit must be between 1 and 2000');
    }
    if (!Number.isInteger(offset) || offset < 0) {
      throw badRequest('offset must be a non-negative integer');
    }
    const all = await matches.ballsSince(id, since);
    const balls = limit === undefined ? all.slice(offset) : all.slice(offset, offset + limit);
    res.json({ balls });
  });

  r.get('/:id/commentary', async (req, res) => {
    const id = known(String(req.params.id));
    const rawSince = req.query.since;
    const rawCycle = req.query.cycle;
    const rawInnings = req.query.innings;
    const rawOver = req.query.over;
    const latestOver = req.query.latestOver === '1' || req.query.latestOver === 'true';
    const since = rawSince === undefined || rawSince === '' ? 0 : Number(rawSince);
    const cycle = rawCycle === undefined || rawCycle === '' ? undefined : Number(rawCycle);
    const innings = rawInnings === undefined || rawInnings === '' ? undefined : Number(rawInnings);
    const over = rawOver === undefined || rawOver === '' ? undefined : Number(rawOver);
    if (!Number.isInteger(since) || since < 0) throw badRequest('since must be a non-negative integer');
    if (cycle !== undefined && (!Number.isInteger(cycle) || cycle < 1)) throw badRequest('cycle must be a positive integer');
    if (innings !== undefined && (!Number.isInteger(innings) || innings < 1 || innings > 2)) throw badRequest('innings must be 1 or 2');
    if (over !== undefined && (!Number.isInteger(over) || over < 1)) throw badRequest('over must be a positive integer');
    res.json(await social.commentarySince(id, since, cycle, { innings, over, latestOver }));
  });

  r.get('/:id/leaderboard', async (req, res) => {
    res.json(await social.leaderboard(known(String(req.params.id)), req.query.scope === 'all' ? 'all' : 'match'));
  });

  r.get('/:id/team-votes', async (req, res) => {
    res.json(await social.teamVotes(known(String(req.params.id)), req.user?.id));
  });

  r.post('/:id/team-votes', requireAuth, async (req, res) => {
    const id = known(String(req.params.id));
    const body = parseBody(teamVoteSchema, req.body);
    res.status(200).json(await social.voteTeam(id, req.user!.id, body.kind, body.team));
  });

  r.get('/:id/predictions', requireAuth, async (req, res) => {
    res.json(await social.myPredictions(known(String(req.params.id)), req.user!.id));
  });

  r.post('/:id/predictions', requireAuth, async (req, res) => {
    const id = known(String(req.params.id));
    const body = parseBody(predictionSchema, req.body);
    res.status(201).json(await social.predict(id, req.user!.id, body));
  });

  r.get('/:id/chat', async (req, res) => {
    res.json(await social.recentChat(known(String(req.params.id))));
  });

  r.get('/:id/summaries', async (req, res) => {
    res.json(await social.inningsSummaries(known(String(req.params.id))));
  });

  r.post('/:id/chat', requireAuth, async (req, res) => {
    const id = known(String(req.params.id));
    const body = parseBody(chatSchema, req.body);
    res.status(201).json({ message: await social.chat(id, req.user!, body.text) });
  });

  r.post('/:id/ask', requireAuth, async (req, res) => {
    const id = known(String(req.params.id));
    const body = parseBody(askSchema, req.body);
    res.json(await social.ask(id, body.question));
  });

  r.post('/:id/simulate', requireRole('admin'), async (req, res) => {
    const id = known(String(req.params.id));
    const sim = simulators.get(id);
    if (!sim) throw badRequest('This match has no simulator on this server.');
    const body = parseBody(simulateSchema, req.body);
    switch (body.action) {
      case 'start': await sim.start(); break;
      case 'stop': await sim.stop(); break;
      case 'reset': await sim.reset(); break;
      case 'speed':
        if (body.intervalMs === undefined) throw badRequest('intervalMs is required for speed');
        sim.setInterval(body.intervalMs);
        break;
    }
    res.json({ simulator: sim.status(), match: matches.summary(id) });
  });

  return r;
}
