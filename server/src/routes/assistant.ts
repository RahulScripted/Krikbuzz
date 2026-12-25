import { Router } from 'express';
import { z } from 'zod';
import { parseBody } from '../lib/http.js';
import type { SocialService } from '../social/service.js';

const questionSchema = z.object({
  question: z.string().trim().min(2, 'Ask a question first.').max(500, 'Keep the question under 500 characters.'),
  matchId: z.string().trim().max(64).optional(),
});

/** The floating Krikbuzz assistant. It answers site questions, not match facts. */
export function assistantRoutes(social: SocialService): Router {
  const r = Router();

  r.post('/', async (req, res) => {
    const body = parseBody(questionSchema, req.body);
    res.json(await social.siteAsk(body.question, body.matchId));
  });

  return r;
}
