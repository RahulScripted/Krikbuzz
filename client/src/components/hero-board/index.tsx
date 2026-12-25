import { useEffect, useState } from 'react';
import { Trophy, X } from 'lucide-react';
import CometDial from '@/components/comet-dial/CometDial';
import Counter from '@/components/counter/Counter';
import ParticleRays from '@/components/particle-rays/ParticleRays';
import { useAppSelector } from '@/store/hooks';
import type { Derived, MatchView } from '@/lib/match';
import { computePlayerOfMatch, projectedScore, requiredRunRate, teamShort } from '@/lib/stats';
import { CreaseTable } from './components/CreaseTable';
import { PlayerOfMatch } from './components/PlayerOfMatch';

/** Derives a realistic delivery speed (km/h) from the latest ball's bowler style and seq. */
function deliverySpeed(ball: MatchView['balls'][number] | undefined): number {
  if (!ball) return 128;
  const style = (ball.bowler.bowlingStyle ?? '').toLowerCase();
  const jitter = ((ball.seq * 37 + ball.over * 13 + ball.ballInOver * 7) % 15);
  if (style.includes('fast')) return 136 + jitter; // 136–150 km/h
  if (style.includes('offbreak') || style.includes('orthodox') || style.includes('spin')) return 82 + jitter; // 82–96 km/h
  if (style.includes('medium')) return 122 + jitter; // 122–136 km/h
  return 124 + jitter;
}

/** Green for slower/spin deliveries, amber for medium, red for express pace. */
function speedAccent(kmh: number): string {
  const t = Math.min(1, Math.max(0, (kmh - 80) / 70));
  const hue = Math.round(145 * (1 - t)); // 145 (green) -> 0 (red)
  return `hsl(${hue} 78% 42%)`;
}

interface Props {
  view: MatchView;
  derived: Derived;
}

const metricBox = 'rounded-lg border border-line bg-[#fafbfa] px-2.5 py-2';
const metricLabel = 'text-[0.68rem] font-semibold uppercase tracking-[0.04em] text-muted';
const metricValue = 'mt-2.5 text-[1.15rem] font-extrabold text-center leading-none tabular-nums';

export function HeroBoard({ view, derived }: Props) {
  const { state, cards, names, result, freeHit } = derived;
  const delay = useAppSelector((s) => s.match.delay);
  const [showPotm, setShowPotm] = useState(false);
  const [dismissedWinCycle, setDismissedWinCycle] = useState<number | null>(null);
  const [celebrationLeft, setCelebrationLeft] = useState(0);

  // The winner shows first; the player of the match comes a little later.
  useEffect(() => {
    if (!result) {
      setShowPotm(false);
      return;
    }
    const timer = setTimeout(() => setShowPotm(true), 8000);
    return () => clearTimeout(timer);
  }, [result]);

  useEffect(() => {
    if (delay?.reason !== 'celebration') {
      setCelebrationLeft(0);
      return;
    }
    const tick = () => setCelebrationLeft(Math.max(0, Math.round((Date.parse(delay.endsAt) - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [delay?.reason, delay?.endsAt]);

  const delayText = delay
    ? {
        drinks: 'Drinks break',
        injury: 'Injury — physio on the field',
        tea: 'Tea break',
        strategic: 'Strategic timeout',
        innings: 'Innings break',
        celebration: 'Victory celebration',
        announcement: 'Match announcement',
        toss: 'Toss complete',
      }[delay.reason]
    : null;
  const inn = state.current;
  const currentCard = cards.find((c) => c.innings === inn.innings);
  const firstCard = inn.innings === 2 ? cards.find((c) => c.innings === 1) : null;

  const overs = currentCard?.overs ?? '0.0';
  const crr = currentCard?.runRate ?? 0;
  const ballsLeft = Math.max(0, state.oversPerInnings * 6 - inn.legalBalls);
  const needed = inn.target === null ? null : Math.max(0, inn.target - inn.runs);
  const rrr = inn.target !== null ? requiredRunRate(inn.target, inn.runs, ballsLeft) : null;
  const proj = inn.innings === 1 ? projectedScore(crr, state.oversPerInnings) : null;
  const potm = result ? computePlayerOfMatch(cards, names) : null;

  const progress = inn.target ? Math.min(100, Math.max(0, (inn.runs / inn.target) * 100)) : 0;
  const lastBall = view.balls.at(-1);
  const ballSpeed = deliverySpeed(lastBall);
  const dialAccent = speedAccent(ballSpeed);
  // Chase colour: red when the current rate trails the required rate, green when it is ahead.
  const crrTone =
    rrr === null || result || Math.abs(crr - rrr) < 0.005
      ? 'text-ink'
      : crr < rrr
        ? 'text-danger'
        : 'text-brand';
  const unit = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

  return (
    <section aria-label="Live scoreboard" className="flex flex-col gap-3">
      <div
        className={`grid gap-3 ${result ? '' : 'sm:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]'}`}
      >
        <div className="flex flex-col rounded-[10px] border border-line bg-white px-4 py-4 shadow-card sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {freeHit && !result && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[0.68rem] font-extrabold uppercase tracking-[0.04em] text-amber-800">
                Free hit
              </span>
            )}
              {delayText && (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[0.68rem] font-extrabold uppercase tracking-[0.04em] text-[#1e3a8a]">
                <span className="size-1.5 animate-dot rounded-full bg-[#1e3a8a]" aria-hidden="true" />
                  {delayText}
                </span>
              )}
            </div>
            <span className="shrink-0 rounded-full bg-[#eef1ef] px-2.5 py-0.5 text-[0.72rem] font-extrabold uppercase tracking-[0.04em] text-[#3c4043]">
              {inn.innings === 1 ? '1st innings' : '2nd innings'}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
              <span className="mb-1.5 text-[1.35rem] font-extrabold leading-none tracking-[0.02em] text-ink">
                {teamShort(names[inn.battingTeam])}
              </span>
              <span className="sr-only">
                {names[inn.battingTeam]} {inn.runs} for {inn.wickets} in {overs} overs
              </span>
              <span className="inline-flex items-baseline leading-none tabular-nums" aria-hidden="true">
                <Counter
                  value={inn.runs}
                  fontSize="clamp(2.4rem, 7vw, 3.4rem)"
                  fontWeight={900}
                  duration={0.6}
                  bounce={0.15}
                  stagger={0.03}
                  className="tracking-[-0.04em] text-ink"
                />
                <Counter
                  value={inn.wickets}
                  prefix="/"
                  fontSize="clamp(1.6rem, 4.5vw, 2.3rem)"
                  fontWeight={900}
                  duration={0.6}
                  bounce={0.15}
                  className="tracking-[-0.04em]"
                  textColor="#9aa1a9"
                />
              </span>
              <span className="mb-1 flex items-baseline gap-1 text-[0.85rem] font-medium tabular-nums text-muted">
                <Counter value={Number(overs)} decimals={1} fontSize="inherit" duration={0.5} />
                <span>ov</span>
              </span>
            </div>

            {lastBall && !result && (
              <div className="flex flex-col items-center">
                <CometDial
                  value={ballSpeed}
                  min={75}
                  max={155}
                  step={1}
                  unit="km/h"
                  label={`Bowling speed ${ballSpeed} km/h`}
                  accent={dialAccent}
                  ink="#1f2937"
                  size={96}
                  sweep={260}
                  thickness={6}
                  speed={35}
                  disabled
                />
                <span className="-mt-1 text-[0.62rem] font-bold uppercase tracking-[0.06em] text-muted">
                  Ball speed
                </span>
              </div>
            )}
          </div>

          {/* The space below never moves, whether or not the chase bar shows. */}
          <div className="mt-3 flex min-h-[2.75rem] flex-col gap-2">
            {result ? (
              <p className="text-[0.9rem] font-bold text-brand-dark">{result}</p>
            ) : needed !== null ? (
              <p className="text-[0.9rem] font-semibold text-ink">
                {teamShort(names[inn.battingTeam])} need{' '}
                <strong className="font-extrabold text-brand">{unit(needed, 'run')}</strong> from{' '}
                <strong className="font-extrabold">{unit(ballsLeft, 'ball')}</strong>
              </p>
            ) : view.balls.length < 12 && view.previousResult ? (
              <p className="text-[0.9rem] font-semibold text-ink">
                Previous match: <strong className="font-extrabold">{view.previousResult}</strong>
              </p>
            ) : null}

            {needed !== null && !result && (
              <div
                className="h-1.5 overflow-hidden rounded-full bg-[#e8ebee]"
                role="progressbar"
                aria-label="Chase progress"
                aria-valuenow={Math.round(progress)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-brand transition-[width] duration-500 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>

          <dl className="mt-1 grid grid-cols-3 gap-2">
            <div className={metricBox}>
              <dt className={metricLabel}>Current RR</dt>
              <dd className={`${metricValue} ${crrTone}`}>
                <Counter value={crr} decimals={2} fontSize="inherit" />
              </dd>
            </div>
            {rrr !== null && !result ? (
              <div className={metricBox}>
                <dt className={metricLabel}>Required RR</dt>
                <dd className={`${metricValue} text-ink`}>
                  <Counter value={rrr} decimals={2} fontSize="inherit" />
                </dd>
              </div>
            ) : proj !== null && !result ? (
              <div className={metricBox}>
                <dt className={metricLabel}>Projected</dt>
                <dd className={`${metricValue} text-ink`}>
                  <Counter value={proj} fontSize="inherit" />
                </dd>
              </div>
            ) : (
              <div className={metricBox}>
                <dt className={metricLabel}>Wickets left</dt>
                <dd className={`${metricValue} text-ink`}>
                  <Counter value={10 - inn.wickets} fontSize="inherit" />
                </dd>
              </div>
            )}
            <div className={metricBox}>
              <dt className={metricLabel}>{inn.target !== null ? 'Target' : 'Overs left'}</dt>
              <dd className={`${metricValue} text-ink`}>
                {inn.target !== null ? (
                  <Counter value={inn.target} fontSize="inherit" />
                ) : (
                  <Counter value={Math.floor(ballsLeft / 6)} fontSize="inherit" />
                )}
              </dd>
            </div>
          </dl>
        </div>

        {!result && <CreaseTable derived={derived} currentCard={currentCard} />}
      </div>

      {result && dismissedWinCycle !== state.cycle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071a15] p-6 text-center text-white"
          role="dialog"
          aria-modal="true"
          aria-label="Match winner celebration"
        >
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <ParticleRays
              color="#009270"
              particleColor="#ffcc00"
              spread={1.25}
              particleCount={9000}
              sparkle={1}
              rippleStrength={1}
              intro
            />
          </div>
          <button
            type="button"
            onClick={() => setDismissedWinCycle(state.cycle)}
            className="absolute top-5 right-5 z-20 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
            aria-label="Close celebration and view scorecard"
          >
            <X size={14} aria-hidden="true" />
            View Scorecard
          </button>
          <div className="relative z-10 flex max-w-xl flex-col items-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em] text-[#7fe0c0] backdrop-blur-sm">
              <Trophy size={14} aria-hidden="true" /> Match Winner
            </span>
            <div className="mt-6 grid size-28 place-items-center rounded-full border-2 border-[#ffcc00] bg-gradient-to-br from-[#009270] to-[#0b3d30] text-3xl font-black tracking-tight text-white shadow-[0_0_48px_rgba(255,204,0,0.45)] sm:size-32 sm:text-4xl">
              {state.result?.winner ? teamShort(names[state.result.winner]) : 'TIE'}
            </div>
            <h2 className="mt-6 text-3xl font-black tracking-tight text-white sm:text-5xl">
              {state.result?.winner ? names[state.result.winner] : 'Match Tied'}
            </h2>
            <p className="mt-2.5 text-base font-semibold text-[#d1fae5] sm:text-xl">{result}</p>
            {potm && (
              <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 py-2.5 text-xs backdrop-blur-sm sm:text-sm">
                <span className="font-extrabold uppercase tracking-[0.06em] text-[#ffcc00]">MVP</span>
                <span className="font-extrabold text-white">{potm.name}</span>
                <span className="text-white/75">({potm.summary})</span>
              </div>
            )}
            {celebrationLeft > 0 && (
              <p className="mt-7 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-4 py-1.5 text-xs font-bold text-[#7fe0c0] tabular-nums backdrop-blur-sm">
                Next match announcement in {String(Math.floor(celebrationLeft / 60)).padStart(2, '0')}:{String(celebrationLeft % 60).padStart(2, '0')}
              </p>
            )}
          </div>
        </div>
      )}

      {potm && showPotm && !result && <PlayerOfMatch potm={potm} />}
    </section>
  );
}
