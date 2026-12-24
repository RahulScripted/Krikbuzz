import { useRef, useState } from 'react';

interface Pt {
  over: number;
  runs: number;
  wickets: number;
}

interface Props {
  pts: Pt[];
  maxOvers: number;
  maxRuns: number;
}

const W = 640;
const H = 220;
const pad = { l: 38, r: 16, t: 18, b: 30 };
const plotW = W - pad.l - pad.r;
const plotH = H - pad.t - pad.b;

/** Runs per over bars with a hover tooltip. */
export function ManhattanChart({ pts, maxOvers, maxRuns }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ pt: Pt; left: number; top: number } | null>(null);
  const slot = plotW / maxOvers;
  const barW = Math.max(4, Math.min(26, slot * 0.55));
  const y = (v: number) => pad.t + plotH - (v / maxRuns) * plotH;

  const move = (clientX: number) => {
    const el = box.current;
    if (!el || pts.length === 0) return;
    const rect = el.getBoundingClientRect();
    const over = Math.max(1, Math.min(maxOvers, Math.ceil((((clientX - rect.left) / rect.width) * W - pad.l) / slot)));
    const pt = pts.find((p) => p.over === over) ?? [...pts].reverse().find((p) => p.over <= over);
    if (!pt) return;
    setHover({ pt, left: ((pad.l + (pt.over - 0.5) * slot) / W) * rect.width, top: (y(pt.runs) / H) * rect.height });
  };

  return (
    <div
      ref={box}
      className="relative"
      onMouseMove={(e) => move(e.clientX)}
      onMouseLeave={() => setHover(null)}
      onTouchMove={(e) => move(e.touches[0].clientX)}
      onTouchEnd={() => setHover(null)}
    >
      <svg className="block h-auto w-full" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Runs per over chart">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = Math.round(maxRuns * t);
          const yy = y(val);
          return (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={yy} y2={yy} stroke="#e5e7eb" />
              <text x={pad.l - 6} y={yy + 4} textAnchor="end" fontSize="10" fill="#6b7280">
                {val}
              </text>
            </g>
          );
        })}

        {pts.map((p, i) => {
          const cx = pad.l + (p.over - 0.5) * slot;
          const bh = (p.runs / maxRuns) * plotH;
          const active = hover?.pt.over === p.over;
          return (
            <g key={p.over}>
              <rect
                className="cb-bar-grow"
                style={{ animationDelay: `${i * 35}ms` }}
                x={cx - barW / 2}
                y={y(p.runs)}
                width={barW}
                height={Math.max(1, bh)}
                rx="2"
                fill={active ? '#007358' : '#009270'}
              />
              {Array.from({ length: p.wickets }).map((_, wi) => (
                <circle className="cb-fade" key={wi} cx={cx} cy={y(p.runs) - 6 - wi * 8} r="3" fill="#d93025" />
              ))}
            </g>
          );
        })}

        {Array.from({ length: maxOvers }).map((_, i) => {
          const ov = i + 1;
          if (maxOvers > 12 && ov % 2 === 1 && ov !== maxOvers) return null;
          return (
            <text key={ov} x={pad.l + (ov - 0.5) * slot} y={H - 10} textAnchor="middle" fontSize="10" fill="#6b7280">
              {ov}
            </text>
          );
        })}
      </svg>

      {hover && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+8px)] whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[0.72rem] font-semibold text-white shadow-lg"
          style={{ left: hover.left, top: hover.top }}
        >
          Over {hover.pt.over} · {hover.pt.runs} run{hover.pt.runs === 1 ? '' : 's'}
          {hover.pt.wickets > 0 && <span className="ml-1 text-[#fca5a5]">· {hover.pt.wickets}W</span>}
        </div>
      )}
    </div>
  );
}
