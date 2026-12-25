import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { byOver, type MatchView, type OverGroup } from '@/lib/match';
import { DeliveryRow } from './components/DeliveryRow';
import { OverStrip } from './components/OverStrip';
import { InningsBreak } from '@/components/innings-break';
import { StrategicTimeout } from '@/components/strategic-timeout';
import { EmptyState } from '@/ui/empty';
import type { Derived } from '@/lib/match';

export function OverFeed({ view, derived }: { view: MatchView; derived: Derived }) {
  const overs = useMemo(() => byOver(view.balls), [view.balls]);
  const [picked, setPicked] = useState<number | null>(null);
  const total = view.detail.oversPerInnings;
  const commentary = useAppSelector((s) => s.match.commentary);
  const overIntro = useAppSelector((s) => s.match.overIntro);
  const batterIntro = useAppSelector((s) => s.match.batterIntro);

  // Only the over in progress shows by default.
  const current = overs[0];
  const expectedOver = Math.floor(derived.state.current.legalBalls / 6) + 1;
  const currentIntro = overIntro && overIntro.cycle === derived.state.cycle &&
    overIntro.innings === derived.state.current.innings && overIntro.over === expectedOver ? overIntro : null;
  const introPending = Boolean(currentIntro && currentIntro.ballInOver === 1 &&
    !view.balls.some((ball) => ball.innings === currentIntro.innings && ball.over === currentIntro.over));
  // At the start of an innings, show the new crease pair and the opening bowler.
  const inn = derived.state.current;
  const inningsStart = inn.legalBalls === 0 && !derived.state.done;
  const innings = inningsStart ? inn.innings : introPending && currentIntro ? currentIntro.innings : current?.innings ?? 1;
  const startGroup: OverGroup | undefined = inningsStart
    ? { key: `start-${inn.innings}`, innings: inn.innings, over: 1, runs: 0, wickets: 0, bowler: currentIntro?.bowler.name ?? derived.bowler?.name ?? '', balls: [] }
    : undefined;
  const upcoming: OverGroup | undefined = introPending
    ? { key: `${currentIntro!.cycle}-${currentIntro!.innings}-${currentIntro!.over}`, innings: currentIntro!.innings, over: currentIntro!.over, runs: 0, wickets: 0, bowler: currentIntro!.bowler.name, balls: [] }
    : undefined;
  const shown = (picked === null ? undefined : overs.find((o) => o.over === picked && o.innings === innings)) ?? startGroup ?? upcoming ?? current;
  const selected = inningsStart ? null
    : picked !== null && overs.some((o) => o.over === picked && o.innings === innings)
      ? picked : introPending ? null : current?.over ?? null;
  const shownOverLabel = shown ? shown.over : null;
  const openingBowler = currentIntro?.bowler.name ?? derived.bowler?.name;
  // The crease intro carries the opening bowler and his figures in one line.
  const inningsIntro = inningsStart && derived.striker && derived.nonStriker && openingBowler
    ? `${derived.striker} and ${derived.nonStriker} are at the crease. ${derived.striker} is on strike. ${openingBowler} [0.0-0-0-0] comes into the attack.`
    : null;
  // Bowler figures at the start of the shown over: overs-maidens-runs-wickets.
  const bowlerIntro = useMemo(() => {
    if (!shown) return null;
    const spells = new Map<number, { legal: number; conceded: number }>();
    let legal = 0;
    let conceded = 0;
    let wickets = 0;
    for (const b of view.balls) {
      if (b.innings !== shown.innings || b.over >= shown.over || b.bowler.name !== shown.bowler) continue;
      // Same rule as the scorecard: byes, leg-byes and penalties are not charged to the bowler.
      const cost = b.extras && (b.extras.type === 'bye' || b.extras.type === 'legbye' || b.extras.type === 'penalty')
        ? 0
        : b.runsBat + (b.extras?.runs ?? 0);
      conceded += cost;
      if (b.wicket && b.wicket.type !== 'runout') wickets += 1;
      if (!b.isLegal) continue;
      legal += 1;
      const over = spells.get(b.over) ?? { legal: 0, conceded: 0 };
      over.legal += 1;
      over.conceded += cost;
      spells.set(b.over, over);
    }
    const maidens = [...spells.values()].filter((o) => o.legal === 6 && o.conceded === 0).length;
    const figures = `${Math.floor(legal / 6)}.${legal % 6}-${maidens}-${conceded}-${wickets}`;
    const back = legal > 0;
    return `${shown.bowler} [${figures}] ${back ? 'is back into the attack.' : 'comes into the attack.'}`;
  }, [shown, view.balls]);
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
      <h2 id="feed-title" className="mb-3 text-base font-extrabold text-gray-900">Live commentary</h2>

      {inningsIntro && (
        <p className="mb-2 px-1 py-1.5 text-[0.84rem] font-normal leading-relaxed text-ink" role="status" aria-live="polite">
          {inningsIntro}
        </p>
      )}

      {batterIntroText && (
        <p className="mb-2 px-1 py-1.5 text-[0.84rem] font-normal leading-relaxed text-ink" role="status" aria-live="polite">
          {batterIntroText}
        </p>
      )}

      {!shown && <EmptyState compact title="No balls yet" description="The first ball is about to be bowled." />}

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
            <p className="text-[0.78rem] font-semibold text-muted">{shown.bowler}</p>
          </header>

          <InningsBreak derived={derived} />
          <StrategicTimeout />

          <ol reversed>
            {shown.balls.map((b) => (
              <DeliveryRow key={b.seq} ball={b} commentary={commentary[b.seq]} />
            ))}
          </ol>

          {bowlerIntro && !inningsIntro && (
            <p className="border-t border-[#f1f3f2] px-1 pt-2.5 pb-1 text-[0.84rem] font-normal leading-relaxed text-ink" role="status" aria-live="polite">
              {bowlerIntro}
            </p>
          )}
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
