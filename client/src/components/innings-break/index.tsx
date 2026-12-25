import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import Counter from '@/components/counter/Counter';
import type { Derived } from '@/lib/match';
import { useAppSelector } from '@/store/hooks';

/** Displays the innings break full-width inside Live commentary, matching StrategicTimeout. */
export function InningsBreak({ derived }: { derived: Derived }) {
  const delay = useAppSelector((s) => s.match.delay);
  const breaking = delay?.reason === 'innings' ? delay : null;
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (!breaking) return;
    const tick = () => setLeft(Math.max(0, Math.round((Date.parse(breaking.endsAt) - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [breaking?.endsAt]);

  if (!breaking) return null;

  const first = derived.cards.find((c) => c.innings === 1);
  const chase = derived.state.current.innings === 2 ? derived.state.current : null;
  const names = derived.names;
  const finished = first
    ? `${names[first.battingTeam]} finished on ${first.runs}/${first.wickets} in ${first.overs} overs.`
    : 'The first innings is complete.';
  const minutes = Math.floor(left / 60);
  const seconds = left % 60;

  return (
    <section
      className="mb-2.5 flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-brand/30 bg-[#0b2a22] px-4 py-2.5 text-white shadow-sm"
      aria-label="Innings break"
      role="status"
      aria-live="polite"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[0.72rem] font-extrabold uppercase tracking-[0.06em] text-white">
          <Timer size={13} aria-hidden="true" />
          Innings break
        </span>
        <span className="text-[0.8rem] font-semibold text-white/90">
          {finished}
          {chase?.target != null && ` ${names[chase.battingTeam]} need ${Math.max(0, chase.target - chase.runs)} to win.`}
        </span>
      </div>
      <div
        className="inline-flex shrink-0 items-center gap-0.5 text-[#7fe0c0]"
        aria-label={`${minutes} minutes ${seconds} seconds remaining`}
      >
        <Counter
          value={minutes}
          minDigits={2}
          direction="down"
          fontSize={22}
          fontWeight={800}
          textColor="#7fe0c0"
          intro={false}
        />
        <span className="px-0.5 text-[22px] font-extrabold leading-none text-[#7fe0c0]" aria-hidden="true">:</span>
        <Counter
          value={seconds}
          minDigits={2}
          direction="down"
          fontSize={22}
          fontWeight={800}
          textColor="#7fe0c0"
          intro={false}
        />
      </div>
    </section>
  );
}
