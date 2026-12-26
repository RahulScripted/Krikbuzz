import { memo } from 'react';
import { mark } from '@/lib/match';
import type { Ball } from '@/types/api';
import { BallMark } from '@/utilities/BallMark';

interface Props {
  ball: Ball;
  commentary?: string;
}

const wordsTone: Record<string, string> = {
  boundary: 'text-brand-dark',
  wicket: 'text-danger',
};

export const DeliveryRow = memo(function DeliveryRow({ ball, commentary }: Props) {
  const m = mark(ball);
  const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const bowler = escapeRegExp(ball.bowler.name);
  const batter = escapeRegExp(ball.batter.name);
  const alignedCommentary = commentary
    ?.replace(/^Over\s+\d+\.\d+\s+—\s+[^:]+:\s*/i, '')
    .replace(new RegExp(`^${bowler}(?:, [^:]+)? to ${batter}:\\s*`, 'i'), '')
    .replace(new RegExp(`^${bowler}\\s+`, 'i'), '')
    .replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());
  return (
    <li className="grid grid-cols-[34px_32px_minmax(0,1fr)] items-start gap-x-2 border-b border-[#f1f3f2] px-1 py-2.5 text-[0.85rem] last:border-b-0 sm:grid-cols-[34px_32px_minmax(0,1fr)_auto]">
      <span className="pt-0.5 text-[0.78rem] font-bold tabular-nums text-muted">{Math.max(0, ball.over - 1)}.{ball.ballInOver}</span>
      <BallMark ball={ball} />
      <div className="min-w-0">
        <p className={`mt-0.5 font-normal leading-snug ${wordsTone[m.tone] ?? 'text-ink'}`}>{alignedCommentary ?? m.words}</p>
        {ball.freeHit && (
          <span className="mt-1 inline-flex rounded-full bg-amber-100 px-1.5 py-0.5 text-[0.6rem] font-extrabold uppercase tracking-[0.04em] text-amber-800">
            Free hit
          </span>
        )}
      </div>
    </li>
  );
});
