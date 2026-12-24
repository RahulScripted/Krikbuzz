import { useRef, useState } from 'react';

interface Pt {
  x: number;
  y: number;
  w: number;
}

interface Props {
  pts: Pt[];
  maxX: number;
  maxY: number;
  yLabel: string;
  color?: string;
  /** Extra words for the tooltip, e.g. "46%". */
  format?: (p: Pt) => string;
}

const W = 640;
const H = 210;
const pad = { l: 42, r: 16, t: 18, b: 30 };
const plotW = W - pad.l - pad.r;
const plotH = H - pad.t - pad.b;

/** Line chart with a hover tooltip and a guide line. */
export function LineChart({ pts, maxX, maxY, yLabel, color = '#009270', format }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ i: number; left: number; top: number } | null>(null);

  const px = (x: number) => pad.l + (x / maxX) * plotW;
  const py = (y: number) => pad.t + plotH - (y / maxY) * plotH;
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(' ');

  const move = (clientX: number) => {
    const el = box.current;
    if (!el || pts.length === 0) return;
    const rect = el.getBoundingClientRect();
    const value = Math.max(1, Math.min(maxX, ((clientX - rect.left) / rect.width) * maxX));
    let i = 0;
    for (let k = 0; k < pts.length; k += 1) if (Math.abs(pts[k].x - value) < Math.abs(pts[i].x - value)) i = k;
    setHover({ i, left: (px(pts[i].x) / W) * rect.width, top: (py(pts[i].y) / H) * rect.height });
  };

  const point = hover ? pts[hover.i] : null;

  return (
    <div
      ref={box}
      className="relative"
      onMouseMove={(e) => move(e.clientX)}
      onMouseLeave={() => setHover(null)}
      onTouchMove={(e) => move(e.touches[0].clientX)}
      onTouchEnd={() => setHover(null)}
    >
      <svg className="block h-auto w-full" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${yLabel} line chart`}>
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

        {pts.length > 0 && (
          <>
            <path
              className="cb-draw"
              pathLength={1}
              d={`M ${px(0)} ${py(0)} ${path}`}
              fill="none"
              stroke={color}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {pts
              .filter((p) => p.w > 0)
              .map((p) => (
                <circle className="cb-fade" key={p.x} cx={px(p.x)} cy={py(p.y)} r="4" fill="#d93025" stroke="#fff" strokeWidth="1.5" />
              ))}
          </>
        )}

        {point && (
          <>
            <line x1={px(point.x)} x2={px(point.x)} y1={pad.t} y2={pad.t + plotH} stroke="#9ca3af" strokeDasharray="3 3" />
            <circle cx={px(point.x)} cy={py(point.y)} r="4.5" fill={color} stroke="#fff" strokeWidth="2" />
          </>
        )}

        <text x={pad.l} y={11} fontSize="10" fill="#6b7280">{yLabel}</text>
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

      {point && hover && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[0.72rem] font-semibold text-white shadow-lg"
          style={{ left: hover.left, top: hover.top }}
        >
          Over {point.x} · {format ? format(point) : `${point.y} ${yLabel}`}
          {point.w > 0 && <span className="ml-1 text-[#fca5a5]">· {point.w}W</span>}
        </div>
      )}
    </div>
  );
}
