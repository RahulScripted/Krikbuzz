import { useEffect, useState, type CSSProperties } from 'react';
import { LoaderCircle, RotateCw, X } from 'lucide-react';
import ball from '@/assets/cricket-ball.webp';

interface Props {
  code: string;
  title: string;
  message: string;
  /** Shown under the message, e.g. a small next step. */
  hint?: string;
  onRetry?: () => boolean | void | Promise<boolean | void>;
  rain?: boolean;
}

const HAND = "'Caveat', 'Segoe Print', 'Comic Sans MS', cursive";

// Scorebook scribbles that swirl in, then get struck out.
const SUMS = [
  { text: '6 + 6 = 13 ?', x: '4%', y: '14%', r: -8 },
  { text: 'LBW?!', x: '76%', y: '8%', r: 7 },
  { text: 'req. RR = 36.0', x: '2%', y: '68%', r: 5 },
  { text: '0 off 0 balls', x: '72%', y: '62%', r: -6 },
];

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&display=swap');
.ss-code { animation: ss-write 1.1s .9s ease-out both; }
.ss-ball { animation: ss-bowl 1.1s cubic-bezier(.3,.7,.4,1) both; }
.ss-shake { animation: ss-shake 2.3s 2s ease-in-out infinite; }
.ss-shadow { animation: ss-shadow 1.1s both; }
.ss-sum { animation: ss-swirl .9s calc(var(--i) * .18s) ease-out both; }
.ss-strike { transform-origin: left; animation: ss-strike .3s calc(1.6s + var(--i) * .2s) ease-out both; }
.ss-q { animation: ss-float 2.4s calc(2s + var(--i) * .4s) ease-in-out infinite both; }
.ss-eyes { transform-box: fill-box; transform-origin: center; animation: ss-blink 3.6s 2s infinite; }
.ss-sweat { animation: ss-drip 2s 2s ease-in infinite both; }
.ss-rain-drop { position: absolute; top: -24px; width: 1.5px; height: 18px; border-radius: 999px; background: linear-gradient(to bottom, transparent, rgba(75, 135, 176, .34)); animation: ss-rain-fall var(--rain-duration) var(--rain-delay) linear infinite; }
@keyframes ss-rain-fall { to { transform: translate3d(-28px, 460px, 0); } }
@keyframes ss-bowl { 0% { transform: translate(-260px,-120px) rotate(-540deg) }
  55% { transform: translate(0,0) rotate(0) } 70% { transform: translateY(-34px) }
  85% { transform: translateY(0) } 92% { transform: translateY(-8px) } 100% { transform: none } }
@keyframes ss-shadow { from { opacity: 0; transform: scale(.3) } to { opacity: 1; transform: none } }
@keyframes ss-shake { 0%,70%,100% { transform: none } 74%,82%,90% { transform: translateX(-4px) rotate(-3deg) }
  78%,86% { transform: translateX(4px) rotate(3deg) } }
@keyframes ss-write { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }
@keyframes ss-swirl { from { opacity: 0; translate: 0 40px; scale: .5 } to { opacity: 1 } }
@keyframes ss-strike { from { transform: scaleX(0) } }
@keyframes ss-float { 0%,100% { opacity: .2; translate: 0 6px } 50% { opacity: 1; translate: 0 -8px } }
@keyframes ss-blink { 0%,92%,100% { transform: none } 95% { transform: scaleY(.1) } }
@keyframes ss-drip { 0% { opacity: 0; translate: 0 0 } 20% { opacity: 1 } 100% { opacity: 0; translate: 0 34px } }
@media (prefers-reduced-motion: reduce) { .ss-scene * { animation: none !important } }
`;

/** The match ball with a face drawn on the clear leather above the seam. */
function BallCharacter({ relieved }: { relieved: boolean }) {
  return (
    <div className="ss-ball relative size-[170px] sm:size-[210px]">
      <div className={relieved ? 'size-full' : 'ss-shake size-full'}>
        <img src={ball} alt="" className="size-full" />
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden="true">
          <g transform="translate(10 12) rotate(-14 40 36)" fill="none" stroke="#2A0705" strokeWidth="1.6" strokeLinecap="round">
            <g className="ss-eyes">
              <ellipse cx="31" cy="33" rx="6.5" ry="7.5" fill="#fff" />
              <ellipse cx="49" cy="33" rx="6.5" ry="7.5" fill="#fff" />
              <circle cx="32" cy={relieved ? 33 : 34} r={relieved ? 3.6 : 2} fill="#2A0705" />
              <circle cx="48" cy={relieved ? 33 : 34} r={relieved ? 3.6 : 2} fill="#2A0705" />
            </g>
            <path d={relieved ? 'M24 22 Q30 19 36 22 M44 22 Q50 19 56 22' : 'M24 23 L35 19 M45 19 L56 23'} />
            {relieved ? (
              <path d="M31 45 Q40 57 49 45 Z" fill="#2A0705" />
            ) : (
              <ellipse cx="40" cy="48" rx="4" ry="4.5" fill="#2A0705" />
            )}
          </g>
          {!relieved && <path className="ss-sweat" d="M63 22 q5 7 0 9 q-5 -2 0 -9Z" fill="#BFE4FF" />}
        </svg>
      </div>
    </div>
  );
}

/** One friendly page for a missing page, a broken page or an offline server. */
export function StatusPage({ code, title, message, hint, onRetry, rain = false }: Props) {
  // Hovering or focusing the way home cheers the ball up.
  const [relieved, setRelieved] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryFailed, setRetryFailed] = useState(false);

  useEffect(() => {
    if (!retryFailed) return;
    const timer = window.setTimeout(() => setRetryFailed(false), 5000);
    return () => window.clearTimeout(timer);
  }, [retryFailed]);

  const retry = async () => {
    if (retrying) return;
    setRetrying(true);
    setRetryFailed(false);
    if (!onRetry) {
      window.location.reload();
      return;
    }
    try {
      setRetryFailed((await onRetry()) === true);
    } catch {
      setRetryFailed(true);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <main className="ss-scene relative mx-auto flex w-full max-w-[1180px] flex-1 flex-col items-center overflow-hidden px-4 py-10 text-center">
      <style>{CSS}</style>

      {rain && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
          {Array.from({ length: 90 }, (_, i) => (
            <span
              key={i}
              className="ss-rain-drop"
              style={{
                left: `${(i * 37) % 100}%`,
                '--rain-duration': `${0.8 + ((i * 7) % 9) / 10}s`,
                '--rain-delay': `${-((i * 13) % 28) / 10}s`,
              } as CSSProperties}
            />
          ))}
        </div>
      )}

      <div className="relative z-10 flex h-[300px] w-full max-w-[760px] items-end justify-center sm:h-[360px]">
        <p
          className="ss-code absolute inset-x-0 top-0 leading-none font-bold text-brand-dark"
          style={{ fontFamily: HAND, fontSize: code.length > 3 ? 'clamp(5rem,20vw,10rem)' : 'clamp(9rem,40vw,17rem)' }}
        >
          {code}
        </p>

        {SUMS.map((s, i) => (
          <span
            key={s.text}
            aria-hidden="true"
            className="ss-sum absolute hidden text-[1.5rem] text-[#4A5955] sm:block"
            style={{ left: s.x, top: s.y, rotate: `${s.r}deg`, fontFamily: HAND, '--i': i } as CSSProperties}
          >
            {s.text}
            <span className="ss-strike absolute top-1/2 -left-1 h-[3px] w-[108%] rounded bg-[#B4412F]" />
          </span>
        ))}

        {!relieved &&
          ['24%', '70%', '62%'].map((left, i) => (
            <span
              key={left}
              aria-hidden="true"
              className="ss-q absolute z-10 text-4xl font-bold text-brand"
              style={{ left, bottom: `${90 + i * 45}px`, fontFamily: HAND, '--i': i } as CSSProperties}
            >
              ?
            </span>
          ))}

        <div className="ss-shadow absolute bottom-0 h-4 w-[160px] rounded-[50%] bg-black/15 blur-sm" />
        <div className="relative mb-2">
          <BallCharacter relieved={relieved} />
        </div>
      </div>

      <h1 className="relative z-10 mt-6 text-[2.2rem] font-bold text-[#0E1A17]" style={{ fontFamily: HAND }}>
        {title}
      </h1>
      <p className="relative z-10 max-w-[60ch] text-[0.95rem] leading-[1.6] text-[#4A5955]">{message}</p>
      {hint && <p className="relative z-10 mt-1.5 max-w-[42ch] text-[0.82rem] text-[#4A5955]">{hint}</p>}

      <div className="relative z-10 mt-6 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
        <button
          type="button"
          disabled={retrying}
          onMouseEnter={() => setRelieved(true)}
          onMouseLeave={() => setRelieved(false)}
          onFocus={() => setRelieved(true)}
          onBlur={() => setRelieved(false)}
          onClick={() => void retry()}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-5 text-[0.9rem] font-bold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait disabled:opacity-75"
        >
          {retrying ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <RotateCw size={16} aria-hidden="true" />}
          {retrying ? 'Loading…' : 'Try again'}
        </button>
      </div>
      {retryFailed && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[95] flex justify-center px-3">
          <div className="pointer-events-auto flex w-full max-w-[420px] animate-rise-up items-center gap-3 rounded-[10px] bg-danger px-3.5 py-3 text-white shadow-[0_14px_40px_rgba(0,0,0,0.28)]" role="alert" aria-live="assertive">
            <picture className="shrink-0">
              <source srcSet="https://fonts.gstatic.com/s/e/notoemoji/latest/1f62d/512.webp" type="image/webp" />
              <img src="https://fonts.gstatic.com/s/e/notoemoji/latest/1f62d/512.gif" alt="😭" width="32" height="32" />
            </picture>
            <span className="flex-1 text-[0.9rem] font-bold">Failed to load. Please try again.</span>
            <button
              type="button"
              className="rounded-full p-1 text-white opacity-80 transition-opacity hover:opacity-100"
              aria-label="Dismiss failed to load notification"
              onClick={() => setRetryFailed(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
