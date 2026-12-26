// Pure rules for predictions, chat moderation, commentary and question routing.
// No I/O here, so every rule can be unit tested without a database.

import type { BallMessage } from '../match/messages.js';

export type Bucket = '0-5' | '6-10' | '11+';
export const BUCKETS: readonly Bucket[] = ['0-5', '6-10', '11+'] as const;

/** The runs bucket an over total falls in. */
export function bucketFor(runs: number): Bucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

/** 10 points for the exact bucket, 3 for the next one up or down, else 0. */
export function pointsFor(pick: Bucket, actual: Bucket): number {
  const a = BUCKETS.indexOf(pick);
  const b = BUCKETS.indexOf(actual);
  if (a < 0 || b < 0) return 0;
  if (a === b) return 10;
  return Math.abs(a - b) === 1 ? 3 : 0;
}

export interface ChatMessage {
  type: 'chat';
  id: number;
  matchId: string;
  user: { id: string; name: string };
  text: string;
  createdAt: string;
}

// A small, safe list of clearly abusive words (English + common Hinglish slurs).
// The rule wants abuse blocked, not strong cricket opinions.
const ABUSIVE: RegExp[] = [
  /\b(idiot|moron|imbecile|cretin|dumbass|jackass)\b/i,
  /\b(stupid|dumb|ugly|fat)\s+(fan|player|team|umpire|captain|people|person|you)\b/i,
  /\b(shut\s+up|go\s+die|kill\s+yourself|kys)\b/i,
  /\b(f+u+c+k+|b+i+t+c+h+|a+s+s+h+o+l+e+|bastard|whore|slut|cunt)\b/i,
  /\b(nigg(er|a)|faggot|retard(ed)?)\b/i,
  /\b(madarchod|bhenchod|chutiya|bsdk|harami|kamina|gandu|randi)\b/i,
];

function normalizeForModeration(text: string): string {
  // Fold accented / diacritic Unicode characters (e.g. "fúçk" -> "fuck") and strip zero-width chars
  let s = text
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');
  // Normalize common leetspeak substitutions
  s = s
    .replace(/[@4]/g, 'a')
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[5$]/g, 's')
    .replace(/7/g, 't')
    .replace(/[*_.-]+/g, ' ');
  // Collapse spaced-out single letters (e.g. "f u c k" -> "fuck")
  s = s.replace(/\b(?:[a-zA-Z]\s+){2,}[a-zA-Z]\b/g, (m) => m.replace(/\s+/g, ''));
  return s.replace(/\s+/g, ' ').trim();
}

/** True when the text is free of abuse (checks both raw and de-obfuscated text). */
export function moderate(text: string): { ok: true } | { ok: false; reason: string } {
  const normalized = normalizeForModeration(text);
  for (const re of ABUSIVE) {
    if (re.test(text) || re.test(normalized)) return { ok: false, reason: 'abuse' };
  }
  return { ok: true };
}

/** One line of commentary built only from the delivery itself. */
export function commentaryFor(b: BallMessage): string {
  const who = b.batter.name;
  const detail = (options: readonly string[]) => options[(b.seq + b.over + b.ballInOver) % options.length];
  const base = b.wicket
    ? b.wicket.type === 'bowled'
      ? `Bowled! ${b.wicket.playerName} is beaten and the stumps are disturbed.`
      : b.wicket.type === 'caught'
        ? `Caught! ${b.wicket.playerName} finds the fielder in the deep.`
        : b.wicket.type === 'lbw'
        ? `The appeal is upheld. ${b.wicket.playerName} is given lbw.`
          : b.wicket.type === 'runout'
        ? `${b.wicket.playerName} is short of the crease after a tight run. Run out.`
            : `${b.wicket.playerName} is beaten outside the crease and stumped.`
    : b.extras?.type === 'wide'
      ? `Wide called; ${b.extras.runs} extra${b.extras.runs === 1 ? '' : 's'} added.`
      : b.extras?.type === 'noball'
        ? `No-ball called${b.runsBat ? `; ${who} gets ${b.runsBat} off the bat` : ''}.`
        : b.extras?.type === 'penalty'
          ? `Five penalty runs are added to ${b.battingTeam}.`
          : b.extras?.type === 'bye' || b.extras?.type === 'legbye'
            ? `${who} cannot make contact and the batters run ${b.extras.runs} ${b.extras.type === 'bye' ? 'bye' : 'leg-bye'}${b.extras.runs === 1 ? '' : 's'}.`
            : b.runsBat === 0
              ? `No run. ${detail(['Good length around off; the batter defends toward cover.', 'Back of a length outside off; the batter checks the shot.', 'On a tight line; the batter blocks it safely into the infield.']).replaceAll('the batter', who)}`
              : b.runsBat === 4
                ? `Four! ${who} ${detail(['drives through the extra-cover gap', 'cuts hard behind point', 'threads it past midwicket'])} and beats the field to the rope.`
                : b.runsBat === 6
                  ? `Six! ${who} gets underneath it and sends it ${detail(['high over long-on', 'deep over midwicket', 'straight back over the bowler'])}.`
                  : b.runsBat === 1
                    ? `${who} ${detail(['nudges it into the square-leg gap', 'works it into the covers', 'guides it behind point'])} and takes one, rotating the strike.`
                    : `${who} ${detail(['pushes it into the midwicket gap', 'places it wide of extra cover', 'works it behind square'])}; the pair come back for ${b.runsBat}.`;
  const free = b.freeHit ? ' Free hit.' : '';
  return `${base}${free}`;
}

export type AskIntent =
  | 'top_scorer'
  | 'best_bowler'
  | 'score'
  | 'target'
  | 'last_over'
  | 'run_rate'
  | 'at_crease'
  | 'result'
  | 'unknown';

/** Maps a plain question to one stored stat. Anything else is refused. */
export function askIntent(question: string): AskIntent {
  const q = question.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!q) return 'unknown';
  if (/\b(world cup|football|soccer|fifa|nba|olympics|tennis|election|president|prime minister|weather|bitcoin|crypto|stock|movie|19\d{2}|20[01]\d)\b/.test(q)) {
    return 'unknown';
  }
  if (/\b(result|who won|winner|who wins|who won the match)\b/.test(q)) return 'result';
  if (/\b(last over|previous over)\b/.test(q)) return 'last_over';
  if (/\b(top scorer|top run|most runs|highest scorer|leading scorer|most run)\b/.test(q)) return 'top_scorer';
  if (/\b(best bowler|most wickets|top wicket|wicket taker|highest wicket)\b/.test(q)) return 'best_bowler';
  if (/\b(run rate|runrate|scoring rate|rpo)\b/.test(q)) return 'run_rate';
  if (/\b(target|chase|chasing|to win|needs? \d* ?runs?|need to win)\b/.test(q)) return 'target';
  if (/\b(at the crease|batting now|who is batting|striker|on strike)\b/.test(q)) return 'at_crease';
  if (/\b(score|scorecard|how many runs|total|wickets?)\b/.test(q)) return 'score';
  return 'unknown';
}
