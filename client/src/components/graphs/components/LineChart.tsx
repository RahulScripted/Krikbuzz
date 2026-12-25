import { useRef, useState } from 'react';

export interface LinePoint {
  x: number;
  y: number;
  w: number;
}

export interface LineSeries {
  pts: LinePoint[];
  color: string;
  /** Shown in the tooltip when there is more than one series. */
  label?: string;
  /** Extra words for the tooltip, e.g. "46%". */
  format?: (p: LinePoint) => string;
}

interface Props {
  series: LineSeries[];
  maxX: number;
  maxY: number;
}

const W = 640;
const H = 210;
const pad = { l: 42, r: 16, t: 18, b: 30 };
const plotW = W - pad.l - pad.r;
const plotH = H - pad.t - pad.b;

/** Line chart with a hover tooltip and a guide line. Draws one line per series. */
export function LineChart({ series, maxX, maxY }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ x: number; left: number; top: number } | null>(null);
  const multi = series.length > 1;

  const px = (x: number) => pad.l + (x / maxX) * plotW;
  const py = (y: number) => pad.t + plotH - (y / maxY) * plotH;

  const move = (clientX: number) => {
    const el = box.current;
    if (!el) return;
    const all = series.flatMap((s) => s.pts);
    if (all.length === 0) return;
    const rect = el.getBoundingClientRect();
    const value = Math.max(1, Math.min(maxX, ((clientX - rect.left) / rect.width) * maxX));
    let nearest = all[0];
    for (const p of all) if (Math.abs(p.x - value) < Math.abs(nearest.x - value)) nearest = p;
    const top = Math.min(...series.flatMap((s) => {
      const p = closest(s.pts, nearest.x);
      return p ? [py(p.y)] : [];
    }));
    setHover({ x: nearest.x, left: (px(nearest.x) / W) * rect.width, top: (top / H) * rect.height });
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
      <svg className="block h-auto w-full" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Line chart">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = Math.round(maxY * t);
          const yy = py(val);
          return (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={yy} y2={yy} stroke="#e5e7eb" />
              <text x={pad.l - 6} y={yy + 4} textAnchor="end" fontSize="10" fill="#6b7280">
                {val}
              </text>
            </g>
          );
        })}

        {series.map((s, si) => {
          if (s.pts.length === 0) return null;
          const path = s.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(' ');
          return (
            <g key={si}>
              <path
                className="cb-draw"
                pathLength={1}
                d={`M ${px(0)} ${py(0)} ${path}`}
                fill="none"
                stroke={s.color}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {s.pts
                .filter((p) => p.w > 0)
                .map((p) => (
                  <circle className="cb-fade" key={p.x} cx={px(p.x)} cy={py(p.y)} r="4" fill="#d93025" stroke="#fff" strokeWidth="1.5" />
                ))}
            </g>
          );
        })}

        {hover && (
          <>
            <line x1={px(hover.x)} x2={px(hover.x)} y1={pad.t} y2={pad.t + plotH} stroke="#9ca3af" strokeDasharray="3 3" />
            {series.map((s, si) => {
              const p = closest(s.pts, hover.x);
              return p ? <circle key={si} cx={px(p.x)} cy={py(p.y)} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" /> : null;
            })}
          </>
        )}

        {Array.from({ length: maxX }).map((_, i) => {
          const ov = i + 1;
          if (maxX > 12 && ov % 2 === 1 && ov !== maxX) return null;
          return (
            <text key={ov} x={px(ov)} y={H - 10} textAnchor="middle" fontSize="10" fill="#6b7280">
              {ov}
            </text>
          );
        })}
      </svg>

      {hover && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[0.72rem] font-semibold text-white shadow-lg"
          style={{ left: hover.left, top: hover.top }}
        >
          <p>Over {hover.x}</p>
          {series.map((s, si) => {
            const p = closest(s.pts, hover.x);
            if (!p) return null;
            return (
              <p key={si} className="flex items-center gap-1.5">
                {multi && <span className="size-1.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden="true" />}
                <span>
                  {multi && s.label ? `${s.label}: ` : ''}
                  {s.format ? s.format(p) : `${p.y}`}
                  {p.w > 0 && <span className="ml-1 text-[#fca5a5]">· {p.w}W</span>}
                </span>
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

function closest(pts: LinePoint[], x: number): LinePoint | null {
  if (pts.length === 0) return null;
  let best = pts[0];
  for (const p of pts) if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
  return best;
}
