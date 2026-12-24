import { mark } from '@/lib/match';
import type { Ball } from '@/types/api';

export function BallMark({ ball }: { ball: Ball }) {
  const m = mark(ball);
  return (
    <span
      className="inline-flex size-7 min-w-7 items-center justify-center rounded-full bg-[#eef0f2] px-[5px] text-[0.76rem] font-extrabold tabular-nums text-ink data-[tone=boundary]:bg-brand data-[tone=boundary]:text-white data-[tone=extra]:bg-amber-100 data-[tone=extra]:text-amber-800 data-[tone=wicket]:bg-danger data-[tone=wicket]:text-white"
      data-tone={m.tone}
    >
      <span aria-hidden="true">{m.text}</span>
      <span className="sr-only">{m.words}</span>
    </span>
  );
}
