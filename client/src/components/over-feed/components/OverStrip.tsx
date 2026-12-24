import { useEffect, useRef } from 'react';
import ballImage from '@/assets/cricket-ball.webp';
import type { OverGroup } from '@/lib/match';

interface Props {
  total: number;
  overs: OverGroup[];
  innings: 1 | 2;
  selected: number | null;
  onPick: (over: number) => void;
}

/** One ball per over. Swipe to move; the arrows step one over at a time. */
export function OverStrip({ total, overs, innings, selected, onPick }: Props) {
  const played = new Map(overs.filter((o) => o.innings === innings).map((o) => [o.over, o]));
  const row = useRef<HTMLDivElement>(null);

  const focus = (over: number) => {
    const el = row.current?.querySelector<HTMLElement>(`[data-over="${over}"]`);
    const box = row.current;
    if (!el || !box) return;
    box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  };

  // The current over always sits in the middle of the row.
  useEffect(() => {
    if (selected) focus(selected);
  }, [selected]);

  return (
    <div className="mt-2 flex items-center gap-2">
      <div
        ref={row}
        className="flex flex-1 gap-[7px] overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="All overs"
      >
        {Array.from({ length: total }, (_, i) => {
          const number = i + 1;
          const over = played.get(number);
          const isSelected = selected === number;
          return (
            <button
              key={number}
              type="button"
              data-over={number}
              disabled={!over}
              aria-pressed={isSelected}
              aria-label={over ? `Show over ${number}` : `Over ${number} not bowled`}
              onClick={() => {
                onPick(number);
                focus(number);
              }}
              className={`relative inline-flex size-[34px] shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] text-[0.76rem] font-bold tabular-nums transition-colors ${
                isSelected
                  ? 'border-brand bg-brand text-white shadow-[inset_0_0_0_3px_rgba(255,255,255,0.13)]'
                  : over
                    ? 'border-[#8ecfba] bg-[radial-gradient(ellipse_at_35%_30%,#ffffff_0%,#f4fbf8_65%,#e5f4ef_100%)] text-ink shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)] hover:border-brand hover:bg-brand-soft'
                    : 'cursor-default border-dashed border-[#d4d9d4] bg-white text-[#b3bab5]'
              }`}
            >
              {over && (
                <img
                  src={ballImage}
                  alt=""
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 size-full rounded-full object-cover ${isSelected ? 'opacity-35 mix-blend-screen' : 'opacity-65'}`}
                />
              )}
              <span className="relative z-10">{number}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
