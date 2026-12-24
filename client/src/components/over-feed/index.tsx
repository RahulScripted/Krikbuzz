import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { byOver, type MatchView, type OverGroup } from '@/lib/match';
import { DeliveryRow } from './components/DeliveryRow';
import { OverStrip } from './components/OverStrip';
import { EmptyState } from '@/ui/empty';
import type { Derived } from '@/lib/match';

export function OverFeed({ view, derived }: { view: MatchView; derived: Derived }) {
  const overs = useMemo(() => byOver(view.balls), [view.balls]);
  const [picked, setPicked] = useState<number | null>(null);
  const total = view.detail.oversPerInnings;
  const delay = useAppSelector((s) => s.match.delay);
  const commentary = useAppSelector((s) => s.match.commentary);
  const overIntro = useAppSelector((s) => s.match.overIntro);
  const batterIntro = useAppSelector((s) => s.match.batterIntro);
  const breaking = delay?.reason === 'strategic' || delay?.reason === 'innings' ? delay : null;
  const [left, setLeft] = useState(0);

  // Counts down while the innings break runs. The strip goes away with the break.
  useEffect(() => {
    if (!breaking) return;
    const tick = () => setLeft(Math.max(0, Math.round((Date.parse(breaking.endsAt) - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [breaking?.endsAt]);

  // Only the over in progress shows by default.
  const current = overs[0];
  const expectedOver = Math.floor(derived.state.current.legalBalls / 6) + 1;
  const currentIntro = overIntro && overIntro.cycle === derived.state.cycle &&
    overIntro.innings === derived.state.current.innings && overIntro.over === expectedOver ? overIntro : null;
  const introPending = Boolean(currentIntro && currentIntro.ballInOver === 1 &&
    !view.balls.some((ball) => ball.innings === currentIntro.innings && ball.over === currentIntro.over));
  const innings = introPending && currentIntro ? currentIntro.innings : current?.innings ?? 1;
  const upcoming: OverGroup | undefined = introPending
    ? { key: `${currentIntro!.cycle}-${currentIntro!.innings}-${currentIntro!.over}`, innings: currentIntro!.innings, over: currentIntro!.over, runs: 0, wickets: 0, bowler: currentIntro!.bowler.name, balls: [] }
    : undefined;
  const shown = (picked === null ? undefined : overs.find((o) => o.over === picked && o.innings === innings)) ?? upcoming ?? current;
  const selected = picked !== null && overs.some((o) => o.over === picked && o.innings === innings)
    ? picked : introPending ? null : current?.over ?? null;
  const shownOverLabel = shown ? (shown.over === 1 ? 1 : shown.over - 1) : null;
  const introText = !batterIntro && currentIntro
    ? `${currentIntro.bowler.name} is coming into the attack. Fielders are getting set.`
    : null;
  const batterIntroText = batterIntro && batterIntro.cycle === derived.state.cycle && batterIntro.innings === derived.state.current.innings
    ? `${batterIntro.batter.name}, ${batterIntro.batter.battingHand === 'right' ? 'right-handed' : 'left-handed'} batter, comes to the crease.`
    : null;
  // A new over brings the view back to the live over.
  useEffect(() => {
    setPicked(null);
  }, [current?.over, innings]);

  const step = (dir: -1 | 1) => {
    const base = selected ?? current?.over ?? 1;
    const wanted = Math.min(total, Math.max(1, base + dir));
    if (overs.some((o) => o.over === wanted && o.innings === innings)) setPicked(wanted);
  };

  return (
    <section className="rounded-lg border border-line bg-white p-3" aria-labelledby="feed-title">
      {breaking && (
        <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border-l-[3px] border-hero bg-blue-50 px-3 py-2.5 text-[0.82rem] font-semibold text-ink">
          <span className="rounded-full bg-hero px-2 py-0.5 text-[0.66rem] font-extrabold uppercase tracking-[0.04em] text-white">
            {breaking.reason === 'strategic' ? 'IPL strategic timeout' : 'Innings break'}
          </span>
          <span>
            {breaking.reason === 'strategic' ? `After over ${current?.over ?? '6 or 14'}. Play resumes after the team break.` : 'The next innings starts when the break ends.'}
          </span>
          <span className="ml-auto tabular-nums font-extrabold text-hero" aria-label={`${left} seconds left`}>
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </span>
        </p>
      )}

      <h2 id="feed-title" className="mb-3 text-base font-extrabold text-gray-900">Live commentary</h2>

      {batterIntroText && (
        <p className="mb-3 rounded-md border-l-[3px] border-brand bg-brand-soft px-3 py-2.5 text-[0.84rem] font-normal leading-relaxed text-brand-dark" role="status" aria-live="polite">
          {batterIntroText}
        </p>
      )}

      {!shown && (
        <>
          {introText && <p className="mb-2 text-[0.84rem] font-normal leading-relaxed text-ink" role="status" aria-live="polite">{introText}</p>}
          <EmptyState compact title="No balls yet" description="The first ball is about to be bowled." />
        </>
      )}

      {shown && (
        <section aria-label={`Over ${shown.over}`}>
          <header className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 rounded bg-[#f4f6f5] px-2.5 py-[7px]">
            <h3 className="flex flex-wrap items-baseline gap-x-1.5 text-[0.86rem] font-extrabold text-brand-dark">
              <span>
                {shownOverLabel} Over{shownOverLabel === 1 ? '' : 's'}
              </span>
              <span className="font-semibold text-[#c9d1cc]">|</span>
              <span className="text-ink">
                {shown.runs} Run{shown.runs === 1 ? '' : 's'}
              </span>
              <span className="font-semibold text-[#c9d1cc]">|</span>
              <span className="text-ink">
                {shown.wickets} Wicket{shown.wickets === 1 ? '' : 's'}
              </span>
            </h3>
            {!introText && <p className="text-[0.78rem] font-semibold text-muted">{shown.bowler}</p>}
          </header>

          {introText && <p className="mb-2 text-[0.84rem] font-normal leading-relaxed text-ink" role="status" aria-live="polite">{introText}</p>}

          <ol reversed>
            {shown.balls.map((b) => (
              <DeliveryRow key={b.seq} ball={b} commentary={commentary[b.seq]} />
            ))}
          </ol>
        </section>
      )}

      <div className="mt-5 border-t border-line pt-4 pb-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted">Overs</p>
          <div className="flex items-center gap-1 sm:hidden">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous over"
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-white text-ink hover:border-brand hover:text-brand"
            >
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next over"
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-white text-ink hover:border-brand hover:text-brand"
            >
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
        <OverStrip total={total} overs={overs} innings={innings} selected={selected} onPick={setPicked} />
      </div>
    </section>
  );
}
