import type { ReactNode } from 'react';
import WarmTooltip from '@/ui/warm-tooltip';

/** Small text-only tooltip for compact labels such as scorecard headings, powered by WarmTooltip. */
export function TextTooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <WarmTooltip content={label} side="top" size="sm" arrow>
      <span tabIndex={0} className="inline-flex cursor-help align-middle outline-none focus-visible:rounded-sm">
        {children}
      </span>
    </WarmTooltip>
  );
}
