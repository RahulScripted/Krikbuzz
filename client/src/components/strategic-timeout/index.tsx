import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import Counter from '@/components/counter/Counter';
import { useAppSelector } from '@/store/hooks';

/** Displays the IPL strategic timeout full-width right before the latest delivery row. */
export function StrategicTimeout() {
  const delay = useAppSelector((s) => s.match.delay);
  const breaking = delay?.reason === 'strategic' ? delay : null;
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (!breaking) return;
    const tick = () => setLeft(Math.max(0, Math.round((Date.parse(breaking.endsAt) - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [breaking?.endsAt]);

  if (!breaking) return null;

  const minutes = Math.floor(left / 60);
  const seconds = left % 60;

  return (
    <section
      className="mb-2.5 flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-brand/30 bg-[#0b2a22] px-4 py-2.5 text-white shadow-sm"
      aria-label="Strategic timeout"
      role="status"
      aria-live="polite"
    >
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[0.72rem] font-extrabold uppercase tracking-[0.06em] text-white">
        <Timer size={13} aria-hidden="true" />
        Strategic timeout
      </span>
      <div
        className="inline-flex items-center gap-0.5 text-[#7fe0c0]"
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
