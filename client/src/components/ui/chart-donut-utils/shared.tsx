import type { DonutSlice } from '../chart-donut';

const FALLBACK_SERIES = [
  'var(--chart-1, #009270)',
  'var(--chart-2, #f0a64a)',
  'var(--chart-3, #3e9ed5)',
  'var(--chart-4, #eda100)',
  'var(--chart-5, #e87ba4)',
];

export function seriesColor(slice: DonutSlice, index: number): string {
  return slice.color ?? FALLBACK_SERIES[index % FALLBACK_SERIES.length];
}

export function formatFull(value: number): string {
  return value.toLocaleString();
}

export function stepIndex(
  key: string,
  current: number | null,
  length: number,
  wrap = true,
): number | undefined {
  if (length <= 0) return undefined;
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    if (current === null) return 0;
    return wrap ? (current + 1) % length : Math.min(length - 1, current + 1);
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    if (current === null) return length - 1;
    return wrap ? (current - 1 + length) % length : Math.max(0, current - 1);
  }
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  return undefined;
}

export function ChartLegend({ items }: { items: { label: string; color: string; value?: string }[] }) {
  return (
    <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-[var(--muted-foreground)]">
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: item.color }} aria-hidden="true" />
          <span className="font-semibold text-[var(--foreground)]">{item.label}</span>
          {item.value && <strong className="tabular-nums text-[var(--foreground)]">{item.value}</strong>}
        </li>
      ))}
    </ul>
  );
}

export function ChartTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: (string | number)[][];
}) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {head.map((col) => (
            <th key={col} scope="col">{col}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
