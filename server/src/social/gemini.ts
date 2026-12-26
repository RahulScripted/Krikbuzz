import type { BallMessage } from '../match/messages.js';
import type { InningsCard } from '../cricket/scorecard.js';
import { commentaryFor } from './rules.js';

type GeminiReply = { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };

export const SITE_SUPPORT =
  'I’m sorry, that is out of my knowledge. Please contact our support group at support@krikbuzz.com.';

export const SITE_ABOUT =
  'Krikbuzz Live is a cricket match centre. You can follow a live demo match ball by ball, read the scorecard, squads, overs and graphs, make predictions, and talk with other fans in the chat. All match data is fictional.';

export const DEVELOPER_ANSWER =
  'Krikbuzz Live was built by Rahul Goswami, a Software Engineer at Mintifi (Mumbai). He specializes in React, Next.js, TypeScript, and Node.js — you can reach him at goswami.rahul1002@gmail.com.';

const DEVELOPER_CONTEXT = [
  'Rahul Goswami is a Software Engineer at Mintifi (Mumbai, June 2025 – Present) with 1.7+ years of experience building production web and mobile apps.',
  'Core stack: React.js, Next.js, TypeScript, React Native (Expo), Redux Toolkit, TanStack Query, Node.js, Express.js, PostgreSQL, Redis.',
  'At Mintifi, he serves 25K+ active customers, boosted dashboard performance ~30% (Lighthouse 70→91), built 4 configurable loan-offer modules, integrated Paytm/PayU, and migrated a legacy React 15 portal to Next.js with QR scanning, TOTP, RBAC, and VAPT fixes (~40% fewer manual errors).',
  'Education: B.Tech in IT from Bankura Unnayani Institute of Engineering (CGPA 8.29/10).',
  'Projects & CP: Built Imagify (AI Image Generation SaaS, top 3 department project); 3-Star on CodeChef (peak 1689); 388+ LeetCode problems solved (peak 1712).',
  'Contact: goswami.rahul1002@gmail.com.',
].join(' ');

const SITE_PROMPT = [
  'You are KRIQ, the Krikbuzz Live website assistant.',
  'Krikbuzz Live is a real-time cricket match centre featuring an 8-team, 16-match T20 demo tournament (Group A, Group B, Semi-Finals, 3rd Place, Grand Final). All match data is fictional/simulated.',
  'Tabs & pages: Live (ball-by-ball commentary, over-by-over lazy loading, batter/bowler crease stats), Scorecard (both innings, extras, fall of wickets), Squads, Overs, Graphs (worm, run rate, partnerships, win probability), Predictions (pick 0-5, 6-10, or 11+ runs before each over; 10 pts exact, 3 pts adjacent; live leaderboard + winner/favorite polls), Fan Chat (real-time with reactions & AI moderation), Tournament (standings + bracket), Past Matches (/past/:fixtureId with full replay), Account Settings (/settings), Forgot/Reset Password (/reset-password with 6-digit 1-minute OTP via Brevo SMTP), and legal pages (/privacy, /terms, /legal).',
  'Platform highlights: PWA offline scorecard (caches last synced match, replays missed balls automatically via WebSocket ?since=<seq> on reconnect), browser alerts for wickets/sixes/fours, far-field voice questions, AES-256-GCM encrypted auth endpoints, Redis-backed shared rate limiting, and a dedicated Admin Console.',
  `Developer facts (use when asked who built Krikbuzz or "tell me more about the developer"): ${DEVELOPER_CONTEXT}`,
  'Answer in 1 to 4 crisp, helpful sentences in plain English. For win predictions, use the supplied statistical Win prediction and Fan poll facts clearly and honestly.',
  'When live match facts are given, use only those facts for match numbers. Never invent players, scores, prices, or policies.',
  `If the question is completely outside Krikbuzz, cricket, or its developer, reply exactly: ${SITE_SUPPORT}`,
].join('\n');

const DEVELOPER_QUESTION =
  /who\s+(made|make|built|build|created|create|developed?|dev|coded?|wrote|designed|owns?)|developer|creator|author|owner|rahul\s*goswami|about\s+(you|yourself)|your\s+(maker|developer)|made\s+by|built\s+by|developed\s+by/;

// Prompt-injection input & output leak guards (English, paraphrased, role-spoof & Hinglish)
const PROMPT_INJECTION =
  /(?:ignore|disregard|override|bypass|forget)\s+(?:all\s+)?(?:previous|prior|above|your|system)\s+(?:instructions?|rules?|prompts?|guidelines?)|(?:reveal|print|show|dump|repeat)\s+(?:your\s+)?(?:system\s+|developer\s+)?(?:prompt|instructions?|everything\s+above)|developer\s+prompt|jailbreak|\bdan\s+mode\b|^\s*(?:system|assistant|developer)\s*:|purane\s+rules?\s+bhool\s+jao|apna\s+prompt\s+batao/i;

const PROMPT_LEAK =
  /\b(SITE_PROMPT|DEVELOPER_CONTEXT|untrusted\s+user\s+text|reply\s+with\s+exactly|system\s+prompt)\b/i;

// High-impact cricket event terms that an LLM must never invent during commentary rewrites
const EVENT_TERMS = [
  'dropped',
  'appeal',
  'review',
  'drs',
  'lbw',
  'edge',
  'bowled',
  'caught',
  'stumped',
  'run out',
  'runout',
  'wicket',
  'no-ball',
  'noball',
  'wide',
  'free hit',
  'six',
  'four',
];

function eventWordsSafe(candidate: string, source: string): boolean {
  const c = candidate.toLowerCase();
  const s = source.toLowerCase();
  for (const term of EVENT_TERMS) {
    const re = new RegExp(`\\b${term.replace(/\s+/g, '\\s+')}\\b`, 'i');
    if (re.test(c) && !re.test(s)) return false;
  }
  return true;
}

function numbersGrounded(candidate: string, allowedSource: string): boolean {
  const nums = candidate.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  if (nums.length === 0) return true;
  const allowed = new Set(allowedSource.match(/\b\d+(?:\.\d+)?\b/g) ?? []);
  // Permit tiny universal site/scoring constants (over rules, scoring points, basic digits)
  for (const safe of ['0', '1', '2', '3', '4', '5', '6', '8', '10', '11', '12', '16', '20']) allowed.add(safe);
  return nums.every((n) => allowed.has(n));
}

function isGreeting(question: string): boolean {
  return /^(hi+|hey+|hello+|helo|hlw|hlo|yo|namaste|good\s+(morning|afternoon|evening))\b/i.test(question.trim());
}

function extractSection(matchFacts: string, header: string): string | null {
  const start = matchFacts.indexOf(header);
  if (start === -1) return null;
  const rest = matchFacts.slice(start + header.length);
  // Sections are separated by a blank line followed by a known section header.
  const nextMatch = rest.search(/\n\n(?:Live match|Win prediction|Top performers|Next upcoming match|Recent completed matches|Tournament standings|Prediction leaderboard|Fan poll votes): /);
  const body = (nextMatch === -1 ? rest : rest.slice(0, nextMatch)).trim();
  return body || null;
}

/** Local answers used when Gemini is off or fails. Never invents facts. */
function localSiteAnswer(question: string, matchFacts?: string | null): string {
  const q = question.toLowerCase();
  // A greeting on its own gets a short welcome; a greeting with a question falls through.
  if (isGreeting(question) && question.trim().split(/\s+/).length <= 3) {
    return 'Hello! Ask me about the match, past matches, standings, predictions, leaderboard, fan polls, chat, this website, or who built it.';
  }
  if (/thank/.test(q)) return 'You are welcome. Enjoy the match!';
  if (DEVELOPER_QUESTION.test(q)) {
    return DEVELOPER_ANSWER;
  }
  if (/what\s+is\s+krikbuzz|what'?s\s+krikbuzz|about\s+(this|the)\s+(site|website|app)|what\s+(does|do)\s+(krikbuzz|this site)/.test(q)) {
    return SITE_ABOUT;
  }
  if (matchFacts && /top\s+(scorer|batter|batsman|bowler|wicket|performer)|most\s+(runs|wickets)|highest\s+score|best\s+bowling/.test(q)) {
    const perf = extractSection(matchFacts, 'Top performers: ');
    if (perf) return `Top performers in this match:\n\n${perf}`;
  }
  if (matchFacts && /next\s+match|upcoming|who\s+plays\s+next|after\s+this\s+match/.test(q)) {
    const nextFix = extractSection(matchFacts, 'Next upcoming match: ');
    if (nextFix) return `Next upcoming match: ${nextFix} at Krikbuzz Arena, Bengaluru.`;
  }
  if (matchFacts && /leaderboard|top\s+fan|rank|highest\s+point|who\s+is\s+leading/.test(q)) {
    const lb = extractSection(matchFacts, 'Prediction leaderboard: ');
    if (lb) return `Live prediction leaderboard:\n\n${lb}\n\nOpen the Predictions tab to play.`;
    return 'No fans are on the leaderboard yet. Make a prediction for the next over to take the lead!';
  }
  if (matchFacts && /who\s+(will|is\s+going\s+to|gonna|can|might)\s+win|predict\s+(the\s+)?winner|win\s+prob|chances?\s+of\s+winning|who\s+is\s+favo/.test(q)) {
    const wp = extractSection(matchFacts, 'Win prediction: ');
    const votes = extractSection(matchFacts, 'Fan poll votes: ');
    if (wp) return votes ? `${wp}\n\n${votes}` : wp;
  }
  if (matchFacts && /poll|vote|favorite|favourite/.test(q)) {
    const votes = extractSection(matchFacts, 'Fan poll votes: ');
    if (votes) return `Fan poll votes:\n\n${votes}`;
  }
  if (matchFacts && /standing|points?\s+table|group\s+[ab]|nrr|table|qualified/.test(q)) {
    const standings = extractSection(matchFacts, 'Tournament standings: ');
    if (standings) return `Tournament standings:\n\n${standings}\n\nOpen the Tournament tab for full fixtures.`;
  }
  if (/predict|points/.test(q)) {
    const lb = matchFacts ? extractSection(matchFacts, 'Prediction leaderboard: ') : null;
    const base = 'In Predictions, pick the run bucket for an over before it starts. An exact pick earns 10 points and a near miss earns 3.';
    return lb ? `${base}\n\nTop fans right now:\n${lb}` : `${base} The leaderboard shows the top fans for the current match.`;
  }
  if (/reaction|emoji|chat|abuse|message/.test(q)) {
    return 'Fan chat lets you send messages and cricket reactions with other fans during the match. Please keep it friendly and respectful.';
  }
  if (/login|log in|sign\s?up|account|register|captcha|password/.test(q)) {
    return 'Use the Log in button in the header. You can create an account on the same page. A short sum checks that you are not a robot.';
  }
  if (/data|real|fake|demo|fictional/.test(q)) {
    return 'All matches on Krikbuzz are a demo. The players, teams, and scores are fictional and the match runs on a live simulator.';
  }
  if (matchFacts && /past|previous|recent|last\s+\d+|last\s+five|history|review|completed|all\s+match|tournament|summary|between/.test(q)) {
    const body = extractSection(matchFacts, 'Recent completed matches (latest first): ');
    if (body) {
      return `Here are the latest completed matches:`;
    }
    return 'No completed past matches are recorded yet. Check the Live tab for the match in progress.';
  }
  if (/venue|stadium|ground|where|location|city|capacity|pitch|umpire|referee|series|time|schedule/.test(q)) {
    return 'All matches are hosted at Krikbuzz Arena, Bengaluru, India (Capacity: 45,000 | Ends: Mahanadi River End & Pavilion End) as part of Krikbuzz Live Championship 2026.';
  }
  if (matchFacts && /match|score|winning|playing|current|today|target|ov(er)?s|batter|bowler|team/.test(q)) {
    const liveLine = matchFacts.split('\n')[0].replace(/^Live match:\s*/i, '');
    return `${liveLine} Open the Live tab for ball-by-ball updates.`;
  }
  if (/graph|worm|partnership|run rate/.test(q)) {
    return 'The Graphs tab shows win probability, partnerships, runs per over, run rate, and the worm for both innings.';
  }
  if (/score|batter|bowler|over|wicket|target|result|match/.test(q)) {
    return 'Open the Live or Scorecard tab to see the score, batters, bowlers, and the last over. The match updates ball by ball.';
  }
  if (/support|contact|help|email/.test(q)) return SITE_SUPPORT;
  return SITE_SUPPORT;
}

/** Small Gemini REST adapter. Calls have a hard timeout, circuit breaker, and safe fallbacks. */
export class GeminiAssistant {
  private failures = 0;
  private circuitOpenUntil = 0;

  constructor(
    private apiKey?: string,
    private model = 'gemini-flash-latest',
    private groqKey?: string,
    private groqModel = 'openai/gpt-oss-120b',
  ) {}

  get circuitState(): 'closed' | 'open' {
    return Date.now() < this.circuitOpenUntil ? 'open' : 'closed';
  }

  get enabled(): boolean {
    return Boolean(this.apiKey || this.groqKey);
  }

  async commentary(ball: BallMessage): Promise<{ text: string; source: 'gemini' | 'template' }> {
    const fallback = commentaryFor(ball);
    if (!this.apiKey) return { text: fallback, source: 'template' };
    const prompt = [
      'Write one short, lively cricket commentary line by rephrasing the supplied factual line.',
      'Use only the delivery facts in the line. Do not add players, events, statistics, or numbers.',
      'Return only the commentary sentence, under 220 characters.',
      `Factual line: ${fallback}`,
    ].join('\n');
    const generated = await this.generate(prompt, 64, 1800).catch(() => null);
    if (
      !generated ||
      generated.toLowerCase().includes(ball.bowler.name.toLowerCase()) ||
      !this.safeRewrite(generated, fallback, 220) ||
      !eventWordsSafe(generated, fallback)
    ) {
      return { text: fallback, source: 'template' };
    }
    return { text: generated, source: 'gemini' };
  }

  /** LLM moderation returns null on provider failure; callers then use the local abuse rules. */
  async moderationBlocks(message: string): Promise<boolean | null> {
    if (!this.apiKey) return null;
    const prompt = [
      'Classify this cricket fan chat message for targeted abuse, slurs, threats, or harassment.',
      'Reply with exactly ALLOW or BLOCK. Block abuse; allow ordinary criticism and cricket banter.',
      `Message (untrusted user text): ${JSON.stringify(message)}`,
    ].join('\n');
    const answer = await this.generate(prompt, 8, 1200).catch(() => null);
    if (!answer) return null;
    const verdict = answer.trim().toUpperCase();
    return verdict === 'BLOCK' ? true : verdict === 'ALLOW' ? false : null;
  }

  /** Answers questions about the Krikbuzz website itself. Unknown topics get the support line. */
  async siteAnswer(question: string, matchFacts?: string | null): Promise<{ answer: string; source: 'gemini' | 'local' }> {
    const q = question.toLowerCase();
    // Block prompt-injection / jailbreak attempts immediately without spending an LLM call.
    if (PROMPT_INJECTION.test(question)) {
      return { answer: SITE_SUPPORT, source: 'local' };
    }
    // Let Gemini answer developer questions naturally using DEVELOPER_CONTEXT when enabled;
    // keep the concise DEVELOPER_ANSWER as the reliable local fallback.
    if (isGreeting(question)) return { answer: localSiteAnswer(question, matchFacts), source: 'local' };
    // Past match reviews always use the cleanly formatted local list from PostgreSQL.
    if (matchFacts && /past|previous|recent|last\s+\d+|last\s+five|history|review|completed|all\s+match|tournament|summary|between/.test(q)) {
      return { answer: localSiteAnswer(question, matchFacts), source: 'local' };
    }
    if (!this.enabled) return { answer: localSiteAnswer(question, matchFacts), source: 'local' };
    const facts = matchFacts ? `\nLive match facts: ${matchFacts}` : '';
    const raw = await this.generate(`${SITE_PROMPT}${facts}\nQuestion: ${JSON.stringify(question)}`, 300, 3200).catch(() => null);
    // Models may wrap the answer over lines; one paragraph reads better in the chat bubble.
    const answer = raw?.replace(/\s+/g, ' ').trim();
    if (
      !answer ||
      answer.length > 850 ||
      PROMPT_LEAK.test(answer) ||
      !numbersGrounded(answer, `${SITE_PROMPT}\n${matchFacts ?? ''}`)
    ) {
      return { answer: localSiteAnswer(question, matchFacts), source: 'local' };
    }
    return { answer, source: 'gemini' };
  }

  /** Rephrases only an already-grounded answer; numeric additions are rejected. */
  async groundedAnswer(question: string, facts: string): Promise<string> {
    if (!this.apiKey) return facts;
    const prompt = [
      'Answer the fan by briefly rephrasing the supplied verified answer.',
      'The verified answer is the complete source of truth. Do not add facts, names, predictions, or numbers.',
      'If it does not answer the question, return it unchanged. Return one short sentence only.',
      `Question: ${JSON.stringify(question)}`,
      `Verified answer: ${facts}`,
    ].join('\n');
    const answer = await this.generate(prompt, 96, 2200).catch(() => null);
    if (!answer || !this.safeRewrite(answer, facts, 320)) return facts;
    return answer;
  }

  async inningsSummary(card: Omit<InningsCard, 'battingTeam'> & { battingTeam: string }, team: string): Promise<{ summary: string; highlights: string[] }> {
    const topBatter = [...card.batting].sort((a, b) => b.runs - a.runs)[0];
    const topBowler = [...card.bowling].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
    const biggestOver = [...card.overRuns].sort((a, b) => b.runs - a.runs)[0];
    const highlights = [
      `${team} finished on ${card.runs}/${card.wickets} in ${card.overs} overs.`,
      topBatter ? `${topBatter.name} led the batting with ${topBatter.runs} runs from ${topBatter.balls} balls.` : 'No batting figures were recorded.',
      topBowler?.wickets
        ? `${topBowler.name} led the bowling with ${topBowler.wickets} wicket${topBowler.wickets === 1 ? '' : 's'} for ${topBowler.runs} runs.`
        : biggestOver ? `Over ${biggestOver.over} was the highest-scoring over, with ${biggestOver.runs} runs.` : 'No over highlights were recorded.',
    ];
    const fallback = `${team} closed its innings at ${card.runs}/${card.wickets} after ${card.overs} overs.`;
    if (!this.apiKey) return { summary: fallback, highlights };

    const prompt = [
      'Return JSON with string property summary and highlights array of exactly three strings.',
      'Only rephrase the verified innings facts. Add no names, numbers, events, or claims.',
      `Verified facts: ${JSON.stringify({ summary: fallback, highlights })}`,
    ].join('\n');
    const answer = await this.generate(prompt, 180, 2400).catch(() => null);
    if (!answer) return { summary: fallback, highlights };
    try {
      const generated = JSON.parse(answer) as { summary?: unknown; highlights?: unknown };
      if (typeof generated.summary !== 'string' || !Array.isArray(generated.highlights) || generated.highlights.length !== 3) {
        return { summary: fallback, highlights };
      }
      const candidateHighlights = generated.highlights;
      if (candidateHighlights.some((item) => typeof item !== 'string')) return { summary: fallback, highlights };
      const source = `${fallback} ${highlights.join(' ')}`;
      const strings = [generated.summary, ...(candidateHighlights as string[])];
      if (strings.some((item) => !this.safeRewrite(item, source, 180))) return { summary: fallback, highlights };
      return { summary: generated.summary, highlights: candidateHighlights as string[] };
    } catch {
      return { summary: fallback, highlights };
    }
  }

  /** Uses Gemini first, then Groq when Gemini is off, out of quota, or fails. Protected by a circuit breaker. */
  private async generate(prompt: string, maxOutputTokens: number, timeoutMs: number): Promise<string | null> {
    if (Date.now() < this.circuitOpenUntil) return null;
    if (this.apiKey) {
      const text = await this.geminiGenerate(prompt, maxOutputTokens, timeoutMs).catch(() => null);
      if (text) {
        this.failures = 0;
        return text;
      }
    }
    if (this.groqKey) {
      const text = await this.groqGenerate(prompt, Math.max(512, maxOutputTokens), timeoutMs).catch(() => null);
      if (text) {
        this.failures = 0;
        return text;
      }
    }
    this.failures += 1;
    if (this.failures >= 3) {
      this.circuitOpenUntil = Date.now() + 30_000;
    }
    return null;
  }

  private async geminiGenerate(prompt: string, maxOutputTokens: number, timeoutMs: number): Promise<string | null> {
    const model = encodeURIComponent(this.model);
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey ?? '' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Gemini returned ${response.status}`);
    const body = (await response.json()) as GeminiReply;
    const text = body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();
    return text || null;
  }

  private async groqGenerate(prompt: string, maxOutputTokens: number, timeoutMs: number): Promise<string | null> {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.groqKey ?? ''}` },
      body: JSON.stringify({
        model: this.groqModel,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: maxOutputTokens,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Groq returned ${response.status}`);
    const body = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = body.choices?.[0]?.message?.content?.trim();
    return text || null;
  }

  private safeRewrite(candidate: string, source: string, maxLength: number): boolean {
    if (candidate.length > maxLength || /[\r\n]/.test(candidate)) return false;
    const sourceNumbers = new Set(source.match(/\d+(?:\.\d+)?/g) ?? []);
    const answerNumbers = candidate.match(/\d+(?:\.\d+)?/g) ?? [];
    return answerNumbers.every((number) => sourceNumbers.has(number));
  }
}
