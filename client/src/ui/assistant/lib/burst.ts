const SPIKES = 22;
const OUTER = 49;
const INNER = 42;

const points = Array.from({ length: SPIKES * 2 }, (_, i) => {
  const r = i % 2 === 0 ? OUTER : INNER;
  const a = (i / (SPIKES * 2)) * Math.PI * 2 - Math.PI / 2;
  return [Math.cos(a) * r, Math.sin(a) * r] as const;
});

const mid = (i: number) => {
  const [x1, y1] = points[i % points.length];
  const [x2, y2] = points[(i + 1) % points.length];
  return `${((x1 + x2) / 2).toFixed(2)} ${((y1 + y2) / 2).toFixed(2)}`;
};

export const BURST_PATH =
  `M${mid(0)} ` +
  points.map((_, i) => `Q${points[(i + 1) % points.length].map((v) => v.toFixed(2)).join(' ')} ${mid(i + 1)}`).join(' ') +
  ' Z';
