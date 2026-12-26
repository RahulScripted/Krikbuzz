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

const SITE_PROMPT = [
  'You are the Krikbuzz Live website assistant.',
  'Krikbuzz is a cricket match centre. It has live scores, ball-by-ball commentary, a scorecard, squads, overs,',
  'graphs (worm, run rate, partnerships, overs), predictions with a leaderboard, fan chat with reactions,',
  'innings summaries, and an admin-only simulator. All match data in this demo is fictional.',
  `The developer of Krikbuzz is Rahul Goswami. Use these facts when someone asks who built the site: ${DEVELOPER_ANSWER}`,
  'Answer in 1 to 3 short sentences in plain, simple English.',
  'Answer questions about Krikbuzz, its developer, cricket, the live match, or the fan account on this site. Greetings are welcome.',
  'When live match facts are given, use only those facts for match questions. Never invent players, numbers, or results.',
  `If the question is outside Krikbuzz, reply exactly: ${SITE_SUPPORT}`,
  'Do not invent features, numbers, prices, or policies.',
].join('\n');

const DEVELOPER_QUESTION =
  /who\s+(made|make|built|build|created|create|developed?|dev|coded?|wrote|designed|owns?)|developer|creator|author|owner|rahul\s*goswami|about\s+(you|yourself)|your\s+(maker|developer)|made\s+by|built\s+by|developed\s+by/;

function isGreeting(question: string): boolean {
  return /^(hi+|hey+|hello+|helo|hlw|hlo|yo|namaste|good\s+(morning|afternoon|evening))\b/i.test(question.trim());
}

function extractSection(matchFacts: string, header: string): string | null {
  const start = matchFacts.indexOf(header);
  if (start === -1) return null;
  const rest = matchFacts.slice(start + header.length);
  // Sections are separated by a blank line followed by a known section header.
  const nextMatch = rest.search(/\n\n(?:Live match|Top performers|Next upcoming match|Recent completed matches|Tournament standings|Prediction leaderboard|Fan poll votes): /);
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
  if (matchFacts && /poll|vote|favorite|favourite|who\s+will\s+win/.test(q)) {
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
    if (!generated || generated.toLowerCase().includes(ball.bowler.name.toLowerCase()) || !this.safeRewrite(generated, fallback, 220)) {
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
    // The developer answer is fixed text, so the full background is always given.
    if (DEVELOPER_QUESTION.test(question.toLowerCase())) return { answer: DEVELOPER_ANSWER, source: 'local' };
    if (isGreeting(question)) return { answer: localSiteAnswer(question, matchFacts), source: 'local' };
    // Past match reviews always use the cleanly formatted local list from PostgreSQL.
    if (matchFacts && /past|previous|recent|last\s+\d+|last\s+five|history|review|completed|all\s+match|tournament|summary|between/.test(question.toLowerCase())) {
      return { answer: localSiteAnswer(question, matchFacts), source: 'local' };
    }
    if (!this.enabled) return { answer: localSiteAnswer(question, matchFacts), source: 'local' };
    const facts = matchFacts ? `\nLive match facts: ${matchFacts}` : '';
    const raw = await this.generate(`${SITE_PROMPT}${facts}\nQuestion: ${JSON.stringify(question)}`, 220, 2600).catch(() => null);
    // Models may wrap the answer over lines; one paragraph reads better in the chat bubble.
    const answer = raw?.replace(/\s+/g, ' ').trim();
    if (!answer || answer.length > 600) {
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
