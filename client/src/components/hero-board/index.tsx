import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Crown, Trophy } from 'lucide-react';
import CometDial from '@/components/comet-dial/CometDial';
import Counter from '@/components/counter/Counter';
import ParticleRays from '@/components/particle-rays/ParticleRays';
import { useAppSelector } from '@/store/hooks';
import type { Derived, MatchView } from '@/lib/match';
import { computePlayerOfMatch, projectedScore, requiredRunRate, teamShort } from '@/lib/stats';
import { TeamBadge } from '@/ui/team-badge';
import { PlayerAvatar } from '@/utilities/PlayerAvatar';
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

const metricBox = 'flex items-center justify-between rounded-lg border border-line bg-[#fafbfa] px-3 py-2 sm:flex-col sm:items-stretch sm:px-2.5 sm:py-2';
const metricLabel = 'text-[0.68rem] font-semibold uppercase tracking-[0.04em] text-muted';
const metricValue = 'text-[1.1rem] font-extrabold leading-none tabular-nums sm:mt-2.5 sm:text-center sm:text-[1.15rem]';

export function HeroBoard({ view, derived }: Props) {
  const { state, cards, names, result, freeHit } = derived;
  const delay = useAppSelector((s) => s.match.delay);
  const [showPotm, setShowPotm] = useState(false);
  const [dismissedWinCycle, setDismissedWinCycle] = useState<number | null>(null);
  const [celebrationLeft, setCelebrationLeft] = useState(0);

  const showCelebration = Boolean(result && dismissedWinCycle !== state.cycle);

  // Lock the underlying page scrollbar while the full-screen victory overlay is open.
  useEffect(() => {
    if (!showCelebration) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [showCelebration]);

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
        celebration: 'Victory',
        announcement: 'Match announcement',
        toss: 'Toss complete',
        drs: 'DRS Review — 3rd Umpire',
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

  if (delay?.reason === 'announcement') {
    return (
      <section aria-label="Upcoming match" className="rounded-[10px] border border-line bg-white px-4 py-6 shadow-card sm:px-6">
        <div className="mb-4 flex items-center justify-center">
          <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-[0.68rem] font-extrabold uppercase tracking-[0.06em] text-[#1e3a8a]">
            Match announcement
          </span>
        </div>
        <div className="flex items-center justify-center gap-6 sm:gap-12">
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamBadge name={view.detail.teamA} size="xl" />
            <span className="text-sm font-extrabold text-ink sm:text-base">{teamShort(view.detail.teamA)}</span>
            <span className="hidden text-xs font-semibold text-muted sm:block">{view.detail.teamA}</span>
          </div>
          <span className="rounded-full bg-[#eef2ef] px-3.5 py-1.5 text-xs font-black uppercase tracking-[0.08em] text-muted">
            vs
          </span>
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamBadge name={view.detail.teamB} size="xl" />
            <span className="text-sm font-extrabold text-ink sm:text-base">{teamShort(view.detail.teamB)}</span>
            <span className="hidden text-xs font-semibold text-muted sm:block">{view.detail.teamB}</span>
          </div>
        </div>
        <p className="mt-4 text-center text-xs font-semibold text-muted">
          Match {state.cycle} | Captains are heading out for the toss
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Live scoreboard" className="flex flex-col gap-3">
      <div
        className={`grid gap-3 ${result ? '' : 'sm:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]'}`}
      >
        <div className="flex flex-col rounded-[10px] border border-line bg-white px-4 py-3 shadow-card sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {freeHit && !result && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[0.68rem] font-extrabold uppercase tracking-[0.04em] text-amber-800">
                Free hit
              </span>
            )}
              {delayText && (
              <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[0.68rem] font-extrabold uppercase tracking-[0.04em] text-[#1e3a8a]">
                  {delayText}
                </span>
              )}
            </div>
            <span className="shrink-0 rounded-full bg-[#eef1ef] px-2.5 py-0.5 text-[0.72rem] font-extrabold uppercase tracking-[0.04em] text-[#3c4043]">
              {inn.innings === 1 ? '1st innings' : '2nd innings'}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 sm:mt-3">
            <div className="flex w-full flex-col items-start gap-y-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-end sm:gap-x-3 sm:gap-y-1">
              <TeamBadge name={names[inn.battingTeam]} size="lg" className="mb-0.5 hidden sm:block" />
              <span className="text-[0.82rem] font-extrabold uppercase leading-none tracking-[0.06em] text-muted sm:mb-1.5 sm:text-[1.35rem] sm:tracking-[0.02em] sm:text-ink">
                {teamShort(names[inn.battingTeam])}
              </span>
              <span className="sr-only">
                {names[inn.battingTeam]} {inn.runs} for {inn.wickets} in {overs} overs
              </span>
              <div className="flex w-full items-baseline justify-center gap-2.5 sm:w-auto sm:justify-start">
                <span className="inline-flex items-baseline leading-none tabular-nums" aria-hidden="true">
                  <Counter
                    value={inn.runs}
                    fontSize="clamp(3.6rem, 13vw, 4rem)"
                    fontWeight={900}
                    duration={0.6}
                    bounce={0.15}
                    stagger={0.03}
                    className="tracking-[-0.04em] text-ink"
                  />
                  <Counter
                    value={inn.wickets}
                    prefix="/"
                    fontSize="clamp(2.25rem, 8vw, 2.6rem)"
                    fontWeight={900}
                    duration={0.6}
                    bounce={0.15}
                    className="tracking-[-0.04em]"
                    textColor="#9aa1a9"
                  />
                </span>
                <span className="mb-1 flex items-baseline gap-1 text-[1.08rem] font-semibold tabular-nums text-muted sm:text-[0.85rem] sm:font-medium">
                  <Counter value={Number(overs)} decimals={1} fontSize="inherit" duration={0.5} />
                  <span>ov</span>
                </span>
              </div>
            </div>

            {lastBall && !result && (
              <div className="hidden flex-col items-center sm:flex">
                <CometDial
                  value={ballSpeed}
                  min={75}
                  max={155}
                  step={1}
                  unit="km/h"
                  label={`Bowling speed ${ballSpeed} km/h`}
                  accent={dialAccent}
                  ink="var(--color-ink)"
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

          {/* The space below never moves on desktop, whether or not the chase bar shows. */}
          <div className="mt-2 flex flex-col gap-1.5 sm:mt-3 sm:min-h-[2.75rem] sm:gap-2">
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

          <dl className="mt-1 hidden grid-cols-3 gap-2 sm:grid">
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

      {result && dismissedWinCycle !== state.cycle && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#071a15] p-3 text-white [scrollbar-width:none] sm:p-5 [&::-webkit-scrollbar]:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Match winner celebration"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDismissedWinCycle(state.cycle);
          }}
        >
          <div className="pointer-events-none fixed inset-0" aria-hidden="true">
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
          <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-[#051510]/72 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.5)] backdrop-blur-md sm:p-7 md:max-w-3xl md:p-8">
            <div className="mb-3 flex justify-end sm:mb-4">
              <button
                type="button"
                onClick={() => setDismissedWinCycle(state.cycle)}
                className="inline-flex min-h-8 cursor-pointer items-center rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[0.72rem] font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
                aria-label="Close celebration and view scorecard"
              >
                View Scorecard
              </button>
            </div>

            <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-[1.05fr_1fr] md:gap-8">
              {/* Left: Winner Hero */}
              <div className="flex flex-col items-center text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ffcc00]/35 bg-[#ffcc00]/10 px-3.5 py-1 text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-[#ffcc00]">
                  <Trophy size={12} aria-hidden="true" /> Match Winner
                </span>

                <div className="relative mt-4 flex flex-col items-center">
                  <Crown
                    size={22}
                    className="mb-1 fill-[#ffcc00] text-[#ffcc00] drop-shadow-[0_0_12px_rgba(255,204,0,0.75)] md:size-6"
                    aria-hidden="true"
                  />
                  <div className="relative grid size-20 place-items-center rounded-full border-2 border-[#ffcc00] bg-white/10 p-2.5 shadow-[0_0_44px_rgba(255,204,0,0.35)] ring-4 ring-white/5 md:size-28 md:p-3 md:ring-8">
                    {state.result?.winner ? (
                      <TeamBadge name={names[state.result.winner]} size="xl" />
                    ) : (
                      <span className="text-2xl font-black text-white md:text-3xl">TIE</span>
                    )}
                  </div>
                </div>

                <h2 className="mt-3.5 text-balance text-2xl font-black leading-tight tracking-tight text-white md:text-3xl">
                  {state.result?.winner ? names[state.result.winner] : 'Match Tied'}
                </h2>
                <p className="mt-1 text-xs font-semibold text-[#d1fae5] md:text-sm">{result}</p>

                {celebrationLeft > 0 && (
                  <p className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3.5 py-1 text-[0.7rem] font-bold tabular-nums text-[#7fe0c0] md:mt-4">
                    Next match in {String(Math.floor(celebrationLeft / 60)).padStart(2, '0')}:{String(celebrationLeft % 60).padStart(2, '0')}
                  </p>
                )}
              </div>

              {/* Right: Score Comparison + Player of the Match */}
              <div className="flex w-full flex-col gap-3 md:border-l md:border-white/10 md:pl-8">
                {cards.length > 0 && (() => {
                  const cardA = cards.find((c) => c.battingTeam === 'A');
                  const cardB = cards.find((c) => c.battingTeam === 'B');
                  const winA = state.result?.winner === 'A';
                  const winB = state.result?.winner === 'B';
                  return (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                      <p className="mb-2.5 text-center text-[0.62rem] font-extrabold uppercase tracking-[0.12em] text-white/55">
                        Final Score
                      </p>
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
                        <div className={`flex flex-col items-center gap-1 ${winA ? 'opacity-100' : 'opacity-65'}`}>
                          <TeamBadge name={names.A} size="sm" />
                          <span className={`text-[0.7rem] font-extrabold uppercase tracking-[0.05em] ${winA ? 'text-[#ffcc00]' : 'text-white/75'}`}>
                            {teamShort(names.A)}
                          </span>
                          <span className="text-base font-black tabular-nums text-white">
                            {cardA ? `${cardA.runs}/${cardA.wickets}` : '—'}
                          </span>
                          {cardA && (
                            <span className="text-[0.64rem] font-semibold tabular-nums text-white/60">({cardA.overs} ov)</span>
                          )}
                        </div>
                        <span className="text-[0.65rem] font-black uppercase tracking-[0.1em] text-white/35">vs</span>
                        <div className={`flex flex-col items-center gap-1 ${winB ? 'opacity-100' : 'opacity-65'}`}>
                          <TeamBadge name={names.B} size="sm" />
                          <span className={`text-[0.7rem] font-extrabold uppercase tracking-[0.05em] ${winB ? 'text-[#ffcc00]' : 'text-white/75'}`}>
                            {teamShort(names.B)}
                          </span>
                          <span className="text-base font-black tabular-nums text-white">
                            {cardB ? `${cardB.runs}/${cardB.wickets}` : '—'}
                          </span>
                          {cardB && (
                            <span className="text-[0.64rem] font-semibold tabular-nums text-white/60">({cardB.overs} ov)</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {potm && (
                  <div className="flex w-full items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 text-left backdrop-blur-sm">
                    <PlayerAvatar name={potm.name} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] text-[#ffcc00]">
                        Player of the Match
                      </p>
                      <p className="truncate text-sm font-extrabold text-white">{potm.name}</p>
                      <p className="truncate text-xs font-semibold text-white/75">{potm.summary}</p>
                    </div>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#ffcc00]/20 text-[#ffcc00]">
                      <Trophy size={14} aria-hidden="true" />
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {potm && showPotm && !result && <PlayerOfMatch potm={potm} />}
    </section>
  );
}
