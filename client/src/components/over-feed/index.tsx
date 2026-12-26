import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { loadCommentary } from '@/store/matchSlice';
import { byOver, type MatchView, type OverGroup } from '@/lib/match';
import { DeliveryRow } from './components/DeliveryRow';
import { OverStrip } from './components/OverStrip';
import { DrsReview } from '@/components/drs-review';
import { InningsBreak } from '@/components/innings-break';
import { StrategicTimeout } from '@/components/strategic-timeout';
import { EmptyState } from '@/ui/empty';
import type { Derived } from '@/lib/match';

export function OverFeed({ view, derived }: { view: MatchView; derived: Derived }) {
  const dispatch = useAppDispatch();
  const overs = useMemo(() => byOver(view.balls), [view.balls]);
  const [picked, setPicked] = useState<number | null>(null);
  const fetchedOversRef = useRef<Set<string>>(new Set());
  const total = view.detail.oversPerInnings;
  const commentary = useAppSelector((s) => s.match.commentary);
  const overIntro = useAppSelector((s) => s.match.overIntro);
  const batterIntro = useAppSelector((s) => s.match.batterIntro);
  const delay = useAppSelector((s) => s.match.delay);
  const toss = useAppSelector((s) => s.match.toss);
  const [preMatchLeft, setPreMatchLeft] = useState(0);
  const preMatchDelay = delay && (delay.reason === 'announcement' || delay.reason === 'toss') ? delay : null;
  const activeToss = toss && toss.cycle === derived.state.cycle ? toss : null;

  useEffect(() => {
    if (!preMatchDelay) return;
    const tick = () => setPreMatchLeft(Math.max(0, Math.round((Date.parse(preMatchDelay.endsAt) - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [preMatchDelay?.endsAt]);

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
  const awaitingToss = preMatchDelay?.reason === 'announcement';
  // The crease intro carries the opening bowler and his figures in one line.
  const inningsIntro = !awaitingToss && inningsStart && derived.striker && derived.nonStriker && openingBowler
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
    const bowlerLine = `${shown.bowler} [${figures}] ${back ? 'is back into the attack.' : 'comes into the attack.'}`;
    if (shown.over === 1 && shown.balls.length > 0) {
      const opening = shown.balls[0];
      return `${opening.batter.name} and ${opening.nonStriker.name} are at the crease. ${opening.batter.name} is on strike. ${bowlerLine}`;
    }
    return bowlerLine;
  }, [shown, view.balls]);
  const batterIntroText = batterIntro && batterIntro.cycle === derived.state.cycle && batterIntro.innings === derived.state.current.innings
    ? `${batterIntro.batter.name}, ${batterIntro.batter.battingHand === 'right' ? 'right-handed' : 'left-handed'} batter, comes to the crease.`
    : null;
  // A new over brings the view back to the live over.
  useEffect(() => {
    setPicked(null);
  }, [current?.over, innings]);

  // Fetch commentary lazily for whichever over is being viewed if any ball is missing text.
  useEffect(() => {
    if (!shown || shown.balls.length === 0) return;
    const missing = shown.balls.some((b) => commentary[b.seq] === undefined);
    if (!missing) return;
    const cacheKey = `${derived.state.cycle}:${shown.innings}:${shown.over}`;
    if (fetchedOversRef.current.has(cacheKey)) return;
    fetchedOversRef.current.add(cacheKey);
    let active = true;
    void api
      .commentary(view.detail.id, view.detail.cycleStartSeq - 1, derived.state.cycle, {
        innings: shown.innings,
        over: shown.over,
      })
      .then((res) => {
        if (active && res.commentary.length > 0) dispatch(loadCommentary(res.commentary));
      })
      .catch(() => {
        fetchedOversRef.current.delete(cacheKey);
      });
    return () => {
      active = false;
    };
  }, [shown?.key, shown?.balls.length, derived.state.cycle, view.detail.id, view.detail.cycleStartSeq, commentary, dispatch]);

  const step = (dir: -1 | 1) => {
    const base = selected ?? current?.over ?? 1;
    const wanted = Math.min(total, Math.max(1, base + dir));
    if (overs.some((o) => o.over === wanted && o.innings === innings)) setPicked(wanted);
  };

  return (
    <section className="rounded-lg border border-line bg-white p-3" aria-labelledby="feed-title">
      <h2 id="feed-title" className="mb-3 text-base font-extrabold text-gray-900">Live commentary</h2>

      {preMatchDelay && (
        <section
          className="mb-2.5 flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-brand/30 bg-[#0b2a22] px-4 py-2.5 text-white shadow-sm"
          aria-label={preMatchDelay.reason === 'toss' ? 'Toss complete' : 'Match announcement'}
          role="status"
          aria-live="polite"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[0.72rem] font-extrabold uppercase tracking-[0.06em] text-white">
              {preMatchDelay.reason === 'toss' ? 'Toss complete' : 'Next match toss'}
            </span>
            <span className="text-[0.8rem] font-semibold text-white/95">
              {preMatchDelay.reason === 'toss' && activeToss
                ? activeToss.summary
                : `Match ${derived.state.cycle}: ${view.detail.teamA} vs ${view.detail.teamB} — captains are heading out for the toss.`}
            </span>
          </div>
          <span className="w-full shrink-0 pt-1 text-center text-4xl font-black leading-none tracking-tight tabular-nums text-[#7fe0c0] sm:w-auto sm:pt-0 sm:text-left sm:text-[0.95rem] sm:font-extrabold">
            {preMatchDelay.reason === 'toss' ? '' : 'Toss in '}
            {String(Math.floor(preMatchLeft / 60)).padStart(2, '0')}:{String(preMatchLeft % 60).padStart(2, '0')}
          </span>
        </section>
      )}

      {inningsIntro && (
        <p className="mb-2 px-1 py-1.5 text-[0.84rem] font-normal leading-relaxed text-ink" role="status" aria-live="polite">
          {inningsIntro}
        </p>
      )}

      {!awaitingToss && batterIntroText && (
        <p className="mb-2 px-1 py-1.5 text-[0.84rem] font-normal leading-relaxed text-ink" role="status" aria-live="polite">
          {batterIntroText}
        </p>
      )}

      {!awaitingToss && !shown && <EmptyState compact title="No balls yet" description="The first ball is about to be bowled." />}

      {!awaitingToss && shown && (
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

          <DrsReview view={view} />
          <InningsBreak derived={derived} />
          <StrategicTimeout />

          {introPending && bowlerIntro && !inningsIntro && (
            <p
              className="mb-2 rounded-md border border-[#d6ebe2] bg-[#f4fbf8] px-3 py-2 text-[0.84rem] font-semibold leading-relaxed text-brand-dark"
              role="status"
              aria-live="polite"
            >
              {bowlerIntro}
            </p>
          )}

          <ol reversed>
            {shown.balls.map((b) => (
              <DeliveryRow key={b.seq} ball={b} commentary={commentary[b.seq]} />
            ))}
          </ol>

          {bowlerIntro && !inningsIntro && !introPending && (
            <p className="border-t border-[#f1f3f2] px-1 pt-2.5 pb-1 text-[0.84rem] font-normal leading-relaxed text-ink" role="status" aria-live="polite">
              {bowlerIntro}
            </p>
          )}

          {activeToss && shown.innings === 1 && shown.over === 1 && (
            <div className="mt-1.5 flex items-baseline gap-2 rounded border border-[#e3ece8] bg-[#f7faf8] px-2.5 py-1.5 text-[0.82rem] leading-relaxed text-ink" role="status">
              <strong className="shrink-0 font-extrabold uppercase tracking-[0.04em] text-brand-dark">Toss:</strong>
              <span>{activeToss.summary}</span>
            </div>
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
