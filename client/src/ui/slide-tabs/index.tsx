import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export interface SlideTab {
  id: string;
  label: ReactNode;
}

interface Props {
  tabs: SlideTab[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  /** Extra classes for the bar, e.g. a scroll box for the match tabs. */
  className?: string;
  /** "pill" draws a rounded bar; "plain" has no border. */
  variant?: 'pill' | 'plain';
  size?: 'sm' | 'md';
}

/**
 * Tabs keep the selected item solid green; hover uses a lighter green tint.
 */
export function SlideTabs({ tabs, value, onChange, ariaLabel, className = '', variant = 'pill', size = 'md' }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const items = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState({ left: 0, top: 0, width: 0, height: 0, ready: false });

  const placeAt = (id: string) => {
    const el = items.current.get(id);
    if (!el) {
      setIndicator((prev) => ({ ...prev, ready: false }));
      return;
    }
    setIndicator({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight, ready: true });
  };

  useLayoutEffect(() => {
    placeAt(value);
  }, [value, tabs.length]);

  useEffect(() => {
    const onResize = () => placeAt(value);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [value]);

  const pad = size === 'sm' ? 'px-3 py-1.5 text-[0.78rem]' : 'px-3.5 py-2 text-[0.82rem]';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`relative flex w-fit max-w-full gap-0.5 ${
        variant === 'pill' ? 'rounded-full border border-line-strong bg-white p-1' : ''
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-0 rounded-full bg-brand shadow-sm transition-[left,top,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${indicator.ready ? 'opacity-100' : 'opacity-0'}`}
        style={{
          left: indicator.left,
          top: variant === 'pill' ? indicator.top : indicator.top,
          width: indicator.width,
          height: indicator.height,
        }}
      />
      {tabs.map((tab) => (
        <button
          key={tab.id}
          ref={(el) => {
            if (el) items.current.set(tab.id, el);
            else items.current.delete(tab.id);
          }}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={`relative z-10 inline-flex shrink-0 cursor-pointer select-none items-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors duration-200 ${pad} ${
            value === tab.id
              ? 'bg-transparent text-white'
              : 'bg-transparent text-ink hover:bg-brand-soft hover:text-brand-dark'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
