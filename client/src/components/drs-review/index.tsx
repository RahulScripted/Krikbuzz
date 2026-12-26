import { useEffect, useState } from 'react';
import { CheckCircle2, MonitorPlay, ShieldCheck, XCircle } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import type { MatchView } from '@/lib/match';

/**
 * Broadcast-grade DRS review card shown in live commentary with a 3-stage
 * TV umpire camera sequence before revealing the final decision:
 *  1. Camera Replay (front-foot no-ball & side-on angle)
 *  2. UltraEdge & Ball Tracking / Crease Zoom
 *  3. Final Decision: OUT (wickets) or NOT OUT (tight dot-ball pad appeals)
 */
export function DrsReview({ view }: { view: MatchView }) {
  const delay = useAppSelector((s) => s.match.delay);
  const active = delay?.reason === 'drs' ? delay : null;
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (!active) {
      setLeft(0);
      return;
    }
    const tick = () => setLeft(Math.max(0, Math.round((Date.parse(active.endsAt) - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [active?.endsAt]);

  if (!active) return null;

  const latestBall = view.balls.at(-1);
  const isOut = Boolean(latestBall?.wicket);
  const wktType = latestBall?.wicket?.type;
  const player = latestBall?.wicket?.playerName ?? latestBall?.batter.name ?? 'The batter';
  const bowler = latestBall?.bowler.name ?? 'the bowler';

  const stage: 1 | 2 | 3 = left >= 5 ? 1 : left >= 2 ? 2 : 3;
  const decided = left <= 1;

  const stageHeadline = decided
    ? isOut
      ? 'FINAL DECISION: OUT'
      : 'FINAL DECISION: NOT OUT'
    : stage === 1
      ? 'Checking Camera Replay'
      : stage === 2
        ? wktType === 'runout'
          ? 'Checking Crease Zoom'
          : 'UltraEdge & Ball Tracking'
        : 'Decision Pending';

  const stageCommentary = decided
    ? isOut
      ? `3rd Umpire (J. Madanagopal): ${player} is OUT — original on-field decision stands.`
      : `3rd Umpire (J. Madanagopal): ${player} is NOT OUT — Ball Tracking missing stumps / Umpire's call.`
    : stage === 1
      ? `3rd Umpire (J. Madanagopal) reviewing front-foot no-ball and side-on camera angles off ${bowler}…`
      : stage === 2
        ? wktType === 'runout'
          ? `Zooming into the crease camera — checking whether ${player}'s bat is grounded before the bails light up…`
          : wktType === 'caught'
            ? `Inspecting UltraEdge spike as the ball passes ${player}'s bat off ${bowler}…`
            : `Ball struck the pads off ${bowler}! Checking UltraEdge and Hawk-Eye Ball Tracking for ${player}…`
        : 'All camera angles verified — flashing the verdict on the big screen…';

  const cardClass = !decided
    ? 'border-amber-300 bg-gradient-to-br from-[#fffdf4] via-white to-[#fef7dc] text-[#1f1a06]'
    : isOut
      ? 'border-red-300 bg-gradient-to-br from-[#fff8f8] via-white to-[#feeaea] text-[#2b0c0c]'
      : 'border-emerald-300 bg-gradient-to-br from-[#f4fbf8] via-white to-[#e3f7ef] text-[#09241b]';

  const iconBoxClass = !decided
    ? 'bg-amber-500 text-white shadow-[0_4px_12px_rgba(245,158,11,0.35)]'
    : isOut
      ? 'bg-red-600 text-white shadow-[0_4px_12px_rgba(220,38,38,0.35)]'
      : 'bg-[#009270] text-white shadow-[0_4px_12px_rgba(0,146,112,0.35)]';

  const pillClass = !decided
    ? 'bg-amber-500 text-white'
    : isOut
      ? 'bg-red-600 text-white'
      : 'bg-[#009270] text-white';

  const timerClass = !decided
    ? 'border-amber-300 bg-amber-100/90 text-amber-900'
    : isOut
      ? 'border-red-200 bg-red-100 text-red-800'
      : 'border-emerald-200 bg-emerald-100 text-emerald-900';

  const steps = ['Camera', wktType === 'runout' ? 'Crease Zoom' : 'UltraEdge', 'Verdict'];

  return (
    <section
      role="status"
      aria-live="assertive"
      aria-label="DRS review"
      className={`mb-3 overflow-hidden rounded-2xl border p-3.5 shadow-[0_6px_22px_rgba(16,24,40,0.08)] transition-all duration-300 sm:p-4 ${cardClass}`}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${iconBoxClass}`} aria-hidden="true">
            {decided ? (
              isOut ? <XCircle size={18} /> : <ShieldCheck size={18} />
            ) : (
              <MonitorPlay size={18} />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.68rem] font-black uppercase tracking-[0.08em] ${pillClass}`}>
                {!decided && <span className="size-1.5 animate-ping rounded-full bg-white" aria-hidden="true" />}
                {stageHeadline}
              </span>
              <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[0.64rem] font-extrabold uppercase tracking-[0.06em] text-black/60">
                {wktType ? wktType.toUpperCase() : 'LBW'}
              </span>
            </div>
            <p className="mt-1.5 text-[0.82rem] font-medium leading-snug text-[#1f2933]">
              {stageCommentary}
            </p>
          </div>
        </div>

        <span className={`inline-flex shrink-0 items-center justify-center self-center rounded-full border px-3 py-1 text-sm font-black tabular-nums sm:self-auto ${timerClass}`}>
          {decided ? 'DONE' : `00:${String(left).padStart(2, '0')}`}
        </span>
      </div>

      {/* 3-step broadcast review timeline */}
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-black/5 pt-2.5" aria-hidden="true">
        {steps.map((label, idx) => {
          const stepNum = idx + 1;
          const activeStep = decided ? true : stepNum <= stage;
          const barColor = decided
            ? isOut
              ? 'bg-red-500'
              : 'bg-[#009270]'
            : activeStep
              ? 'bg-amber-500'
              : 'bg-black/10';
          return (
            <div key={label} className="flex flex-col gap-1">
              <div className={`h-1.5 rounded-full transition-all duration-300 ${barColor}`} />
              <span className={`inline-flex items-center gap-1 text-[0.62rem] font-extrabold uppercase tracking-[0.06em] ${activeStep ? 'text-[#1f2933]' : 'text-black/35'}`}>
                {activeStep && <CheckCircle2 size={10} className={decided ? (isOut ? 'text-red-500' : 'text-[#009270]') : 'text-amber-500'} />}
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
