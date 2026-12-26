import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion, type Transition } from 'motion/react';
import { Check, Mic, MicOff, Pause, RotateCcw, Trash2 } from 'lucide-react';

export interface AiRecorderProps {
  /** Called when the user commits (clicks Check) with the duration in ms. */
  onCommit?: (durationMs: number) => void;
  /** Called when the user discards (clicks Trash). */
  onDiscard?: () => void;
  /** Called right as recording starts (after mic access succeeds). */
  onStart?: () => void;
  /** Called when mic permission is denied or unavailable. */
  onError?: (reason: 'denied' | 'unavailable') => void;
  /** Controlled flag so parent can return the recorder to idle when SpeechRecognition ends. */
  active?: boolean;
  /** Stop automatically after this many seconds. */
  maxDuration?: number;
  /** Accent color for the recording dot and Check button. */
  accent?: string;
  /** Height of the control in px. */
  size?: number;
  /** Disable starting while assistant is replying. */
  disabled?: boolean;
  className?: string;
}

type Phase = 'idle' | 'requesting' | 'recording' | 'paused' | 'denied' | 'unavailable';

const SAMPLE_MS = 50;
const BAR = 2.5;
const BAR_GAP = 2;
const spring: Transition = { type: 'spring', stiffness: 450, damping: 36 };
const ease = [0.22, 1, 0.36, 1] as const;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const hash = (n: number, seed: number) => {
  const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const noise = (x: number, seed = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i, seed) * (1 - u) + hash(i + 1, seed) * u;
};
const speech = (t: number) => {
  const gate = clamp((noise(t * 0.45, 3) - 0.25) * 2.4);
  return clamp(0.06 + gate * (0.2 + noise(t * 5.2, 11) * 0.8));
};
const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function IconButton({
  label,
  onClick,
  children,
  className = '',
  style,
  dim,
  reduced,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  dim: number;
  reduced: boolean;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      whileTap={reduced ? undefined : { scale: 0.9 }}
      transition={spring}
      className={`grid shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors outline-none hover:bg-black/5 hover:text-ink focus-visible:ring-2 focus-visible:ring-brand/40 ${className}`}
      style={{ width: dim, height: dim, ...style }}
    >
      {children}
    </motion.button>
  );
}

/**
 * Compact, flex-safe inline AI voice recorder (adapted from Tweenly AI Recorder)
 * styled for Krikbuzz Live with zero horizontal overflow.
 */
export function AiRecorder({
  onCommit,
  onDiscard,
  onStart,
  onError,
  active,
  maxDuration = 60,
  accent = '#009270',
  size = 36,
  disabled = false,
  className = '',
}: AiRecorderProps) {
  const reduced = Boolean(useReducedMotion());
  const [phase, setPhase] = useState<Phase>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [announce, setAnnounce] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const baseRef = useRef(0);
  const segRef = useRef(0);
  const aliveRef = useRef(true);
  const phaseRef = useRef<Phase>('idle');
  const prevActiveRef = useRef<boolean | undefined>(active);
  const live = useRef({ onCommit, onDiscard, onStart, onError, maxDuration });

  const inner = Math.max(24, size - 8);
  const icon = Math.round(inner * 0.54);
  const capturing = phase === 'recording' || phase === 'paused';

  useEffect(() => {
    live.current = { onCommit, onDiscard, onStart, onError, maxDuration };
    phaseRef.current = phase;
  });

  const release = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    analyserRef.current = null;
    void ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
  };

  const elapsedNow = () =>
    baseRef.current + (phaseRef.current === 'recording' ? performance.now() - segRef.current : 0);

  const begin = () => {
    baseRef.current = 0;
    segRef.current = performance.now();
    phaseRef.current = 'recording';
    setElapsed(0);
    setPhase('recording');
    setAnnounce('Listening started');
    live.current.onStart?.();
  };

  const finish = (commit: boolean) => {
    const duration = elapsedNow();
    phaseRef.current = 'idle';
    release();
    setPhase('idle');
    setAnnounce(commit ? `Stopped, ${fmt(duration)}` : 'Discarded');
    if (commit) live.current.onCommit?.(duration);
    else live.current.onDiscard?.();
  };

  const start = () => {
    if (disabled || phaseRef.current === 'recording' || phaseRef.current === 'paused') return;
    // Open the recording bar immediately on click — never block the UI waiting on getUserMedia.
    begin();
    if (!navigator.mediaDevices?.getUserMedia) return;
    navigator.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      })
      .then((stream) => {
        if (!aliveRef.current || (phaseRef.current !== 'recording' && phaseRef.current !== 'paused')) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        try {
          const ctx = new AudioContext();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          analyser.smoothingTimeConstant = 0.5;
          ctx.createMediaStreamSource(stream).connect(analyser);
          ctxRef.current = ctx;
          analyserRef.current = analyser;
        } catch {
          // Waveform falls back to smooth simulated level if Web Audio fails.
        }
      })
      .catch((err: unknown) => {
        if (!aliveRef.current) return;
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          release();
          phaseRef.current = 'denied';
          setPhase('denied');
          setAnnounce('Microphone access denied');
          live.current.onError?.('denied');
        }
        // Other transient errors keep SpeechRecognition running with the simulated waveform.
      });
  };

  const pause = () => {
    baseRef.current += performance.now() - segRef.current;
    phaseRef.current = 'paused';
    setPhase('paused');
    setAnnounce('Paused');
  };

  const resume = () => {
    segRef.current = performance.now();
    phaseRef.current = 'recording';
    setPhase('recording');
    setAnnounce('Resumed');
  };

  // Sync with parent SpeechRecognition state in both directions:
  // - active=true starts the recorder UI if parent launched voice after permission grant.
  // - active transitioning true -> false stops the recorder UI when SpeechRecognition ends externally.
  // Guard with prevActiveRef so clicking Start while active is still false never resets the UI back to idle.
  useEffect(() => {
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = active;
    if (active === true && phaseRef.current === 'idle') {
      baseRef.current = 0;
      segRef.current = performance.now();
      phaseRef.current = 'recording';
      setElapsed(0);
      setPhase('recording');
      setAnnounce('Listening started');
    } else if (wasActive === true && active === false && (phaseRef.current === 'recording' || phaseRef.current === 'paused')) {
      release();
      phaseRef.current = 'idle';
      setPhase('idle');
    }
  }, [active]);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      release();
    };
  }, []);

  useEffect(() => {
    if (!capturing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    let raf = 0;
    let lastSample = performance.now();
    let shownSec = -1;
    let W = 0;
    let H = 0;
    const samples: number[] = [];
    const buf = new Uint8Array(512);

    const resize = () => {
      if (!canvas || !ctx) return;
      const r = canvas.getBoundingClientRect();
      W = r.width;
      H = r.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const level = (now: number) => {
      const an = analyserRef.current;
      if (an) {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < an.fftSize && i < buf.length; i += 1) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        return clamp(Math.sqrt(sum / Math.min(an.fftSize, buf.length)) * 9.5);
      }
      return speech(now / 1000);
    };

    const tick = (now: number) => {
      const recording = phaseRef.current === 'recording';
      if (recording) {
        while (now - lastSample >= SAMPLE_MS) {
          lastSample += SAMPLE_MS;
          samples.push(level(lastSample));
          if (samples.length > 160) samples.shift();
        }
        const ms = baseRef.current + now - segRef.current;
        const sec = Math.floor(ms / 1000);
        if (sec !== shownSec) {
          shownSec = sec;
          setElapsed(ms);
        }
        if (live.current.maxDuration && ms >= live.current.maxDuration * 1000) {
          finish(true);
          return;
        }
      } else {
        lastSample = now;
      }

      if (canvas && ctx) {
        const r = canvas.getBoundingClientRect();
        if (Math.abs(r.width - W) > 1 || Math.abs(r.height - H) > 1) resize();
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = accent;
        const step = BAR + BAR_GAP;
        const shift = recording && !reduced ? ((now - lastSample) / SAMPLE_MS) * step : 0;
        const count = Math.ceil(W / step) + 1;
        for (let i = 0; i < count; i += 1) {
          const v = samples[samples.length - 1 - i] ?? 0;
          const x = W - BAR - i * step - shift + step;
          if (x < -BAR) break;
          const h = Math.max(BAR, v * H);
          const edge = clamp(x / (W * 0.2));
          ctx.globalAlpha = (recording ? 0.9 : 0.35) * edge;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, (H - h) / 2, BAR, h, BAR / 2);
          else ctx.rect(x, (H - h) / 2, BAR, h);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [capturing, reduced, accent]);

  const group =
    phase === 'recording' || phase === 'paused'
      ? 'rec'
      : phase === 'denied' || phase === 'unavailable'
        ? 'blocked'
        : 'idle';
  const fade: Transition = reduced ? { duration: 0 } : { duration: 0.2, ease };
  const contentMotion = {
    initial: { opacity: 0, filter: 'blur(3px)' },
    animate: { opacity: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, filter: 'blur(3px)' },
    transition: fade,
  };

  return (
    <div className={`min-w-0 ${group === 'rec' || group === 'blocked' ? 'flex w-full flex-1' : 'inline-flex'} ${className}`}>
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
      <motion.div
        layout
        transition={reduced ? { duration: 0 } : spring}
        className={`relative flex items-center overflow-hidden border bg-[#f4fbf8] text-ink ${
          group === 'idle'
            ? 'border-line-strong bg-[#eef2f0] p-0'
            : 'w-full border-brand/30 px-1.5 shadow-[0_2px_8px_rgba(0,146,112,0.12)]'
        }`}
        style={{ height: size, borderRadius: group === 'idle' ? 10 : size / 2, minWidth: size }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {group === 'idle' && (
            <motion.button
              key="idle"
              type="button"
              layout="position"
              {...contentMotion}
              onClick={() => void start()}
              disabled={disabled || phase === 'requesting'}
              aria-label="Ask by voice"
              title="Ask by voice"
              whileTap={reduced ? undefined : { scale: 0.92 }}
              className="grid shrink-0 cursor-pointer place-items-center rounded-[10px] text-[#2b3a34] outline-none transition-colors hover:bg-brand-soft hover:text-brand-dark focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ width: size - 2, height: size - 2 }}
            >
              <Mic style={{ width: icon, height: icon }} aria-hidden />
            </motion.button>
          )}

          {group === 'blocked' && (
            <motion.div key="blocked" layout="position" {...contentMotion} className="flex w-full items-center gap-2 px-1">
              <span className="grid shrink-0 place-items-center text-red-500" style={{ width: inner, height: inner }}>
                <MicOff style={{ width: icon, height: icon }} aria-hidden />
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-muted">
                {phase === 'denied' ? 'Microphone access denied' : 'No microphone found'}
              </span>
              <IconButton label="Try again" onClick={() => void start()} dim={inner} reduced={reduced}>
                <RotateCcw style={{ width: icon * 0.85, height: icon * 0.85 }} aria-hidden />
              </IconButton>
            </motion.div>
          )}

          {group === 'rec' && (
            <motion.div key="rec" layout="position" {...contentMotion} className="flex w-full min-w-0 items-center gap-1.5">
              <IconButton label="Discard recording" onClick={() => finish(false)} dim={inner} reduced={reduced}>
                <Trash2 style={{ width: icon * 0.85, height: icon * 0.85 }} aria-hidden />
              </IconButton>
              <div className="flex shrink-0 items-center gap-1.5 pl-0.5">
                <motion.span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: accent }}
                  animate={phase === 'recording' && !reduced ? { opacity: [1, 0.3, 1] } : { opacity: phase === 'recording' ? 1 : 0.35 }}
                  transition={phase === 'recording' && !reduced ? { duration: 1.4, repeat: Infinity, ease: [0.76, 0, 0.24, 1] } : fade}
                />
                <span role="timer" aria-label={`Recording time ${fmt(elapsed)}`} className="w-8 text-[0.72rem] font-bold tabular-nums text-brand-dark">
                  {fmt(elapsed)}
                </span>
              </div>
              <canvas
                ref={canvasRef}
                aria-hidden
                className="block min-w-0 flex-1"
                style={{ height: Math.round(size * 0.56) }}
              />
              {phase === 'recording' ? (
                <IconButton label="Pause recording" onClick={pause} dim={inner} reduced={reduced}>
                  <Pause style={{ width: icon * 0.85, height: icon * 0.85 }} aria-hidden />
                </IconButton>
              ) : (
                <IconButton label="Resume recording" onClick={resume} dim={inner} reduced={reduced}>
                  <Mic style={{ width: icon * 0.85, height: icon * 0.85 }} aria-hidden />
                </IconButton>
              )}
              <IconButton
                label="Stop and send"
                onClick={() => finish(true)}
                dim={inner}
                reduced={reduced}
                className="text-white hover:bg-transparent hover:text-white hover:brightness-110"
                style={{ backgroundColor: accent }}
              >
                <Check style={{ width: icon, height: icon }} strokeWidth={2.5} aria-hidden />
              </IconButton>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export default AiRecorder;
