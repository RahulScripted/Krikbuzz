import type { ReactNode } from 'react';
import { useId } from 'react';

/** Small text-only tooltip for compact labels such as scorecard headings. */
export function TextTooltip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <span className="group relative inline-flex align-middle">
      <span tabIndex={0} aria-describedby={id} className="cursor-help outline-none focus-visible:rounded-sm">
        {children}
      </span>
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-md border border-line bg-white px-2.5 py-1.5 text-xs font-medium normal-case tracking-normal text-ink opacity-0 shadow-[0_4px_14px_rgba(16,24,40,0.16)] transition duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}
