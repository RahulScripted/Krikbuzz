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
        className="flex flex-1 gap-2 overflow-x-auto px-2 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
              className={`relative inline-flex size-[34px] shrink-0 items-center justify-center rounded-full text-[0.76rem] font-bold tabular-nums transition-[filter,opacity,box-shadow] ${
                over
                  ? `overflow-hidden text-white ${
                      isSelected
                        ? 'ring-2 ring-brand ring-offset-2 ring-offset-white shadow-[0_2px_8px_rgba(0,146,112,0.35)]'
                        : 'opacity-75 hover:opacity-100 hover:brightness-110'
                    }`
                  : 'cursor-default border border-dashed border-[#d4d9d4] bg-white text-[#b3bab5]'
              }`}
            >
              {over && (
                <img
                  src={ballImage}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full rounded-full object-cover"
                />
              )}
              <span className={`relative z-10 ${over ? '[text-shadow:0_1px_2px_rgba(0,0,0,0.55)]' : ''}`}>{number}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
