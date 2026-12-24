import type { BallMessage } from '../match/messages.js';
import type { InningsCard } from '../cricket/scorecard.js';
import { commentaryFor } from './rules.js';

type GeminiReply = { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };

/** Small Gemini REST adapter. Calls have a hard timeout and always have safe fallbacks. */
export class GeminiAssistant {
  constructor(
    private apiKey?: string,
    private model = 'gemini-3.8-flash',
  ) {}

  get enabled(): boolean {
    return Boolean(this.apiKey);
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

  private async generate(prompt: string, maxOutputTokens: number, timeoutMs: number): Promise<string | null> {
    if (!this.apiKey) return null;
    const model = encodeURIComponent(this.model);
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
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

  private safeRewrite(candidate: string, source: string, maxLength: number): boolean {
    if (candidate.length > maxLength || /[\r\n]/.test(candidate)) return false;
    const sourceNumbers = new Set(source.match(/\d+(?:\.\d+)?/g) ?? []);
    const answerNumbers = candidate.match(/\d+(?:\.\d+)?/g) ?? [];
    return answerNumbers.every((number) => sourceNumbers.has(number));
  }
}
