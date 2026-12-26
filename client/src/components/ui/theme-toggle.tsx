import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Moon } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToggleSize = 'sm' | 'md' | 'lg';

function ThemeSunIcon({ className, size }: { className?: string; size: number }) {
  return (
    <svg
      aria-hidden
      className={cn('block shrink-0', className)}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="12" cy="12" fill="currentColor" r="3.25" />
      <g stroke="currentColor" strokeLinecap="round" strokeWidth="2">
        <path d="M12 2.5v2.5" />
        <path d="M12 19v2.5" />
        <path d="M4.22 4.22l1.77 1.77" />
        <path d="M18.01 18.01l1.77 1.77" />
        <path d="M2.5 12h2.5" />
        <path d="M19 12h2.5" />
        <path d="M4.22 19.78l1.77-1.77" />
        <path d="M18.01 5.99l1.77-1.77" />
      </g>
    </svg>
  );
}

interface ThemeToggleProps {
  className?: string;
  size?: ToggleSize;
}

const sizeConfig = {
  sm: {
    track: 'h-6 w-11',
    knob: 'h-4 w-4',
    knobOffset: 'left-[calc(100%-1.125rem)]',
    knobStart: 'left-0.5',
    icon: 11,
    sunIcon: 11,
  },
  md: {
    track: 'h-8 w-14',
    knob: 'h-6 w-6',
    knobOffset: 'left-[calc(100%-1.625rem)]',
    knobStart: 'left-0.5',
    icon: 15,
    sunIcon: 15,
  },
  lg: {
    track: 'h-10 w-[4.5rem]',
    knob: 'h-8 w-8',
    knobOffset: 'left-[calc(100%-2.125rem)]',
    knobStart: 'left-0.5',
    icon: 19,
    sunIcon: 19,
  },
};

export function ThemeToggle({ className, size = 'sm' }: ThemeToggleProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isDark, setIsDark] = useState(false);
  const config = sizeConfig[size];

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const initial = saved === 'dark';
    setIsDark(initial);
    document.documentElement.classList.toggle('dark', initial);

    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const toggle = useCallback(async () => {
    const next = !document.documentElement.classList.contains('dark');
    const apply = () => {
      flushSync(() => {
        setIsDark(next);
        document.documentElement.classList.toggle('dark', next);
        localStorage.setItem('theme', next ? 'dark' : 'light');
      });
    };

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (!doc.startViewTransition || reduced || !buttonRef.current) {
      apply();
      return;
    }

    const { left, top, width, height } = buttonRef.current.getBoundingClientRect();
    const centerX = left + width / 2;
    const centerY = top + height / 2;
    const maxDistance = Math.hypot(
      Math.max(centerX, window.innerWidth - centerX),
      Math.max(centerY, window.innerHeight - centerY),
    );

    const transition = doc.startViewTransition(apply);
    await transition.ready;

    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${centerX}px ${centerY}px)`,
          `circle(${maxDistance}px at ${centerX}px ${centerY}px)`,
        ],
      },
      {
        duration: 650,
        easing: 'ease-in-out',
        pseudoElement: '::view-transition-new(root)',
      },
    );
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={cn(
        'relative shrink-0 cursor-pointer rounded-full border-2 transition-colors duration-500 ease-[cubic-bezier(0.68,-0.55,0.265,1.55)]',
        config.track,
        isDark ? 'border-white/25 bg-[#121c18]' : 'border-white/50 bg-[#fef3c7]/95',
        className,
      )}
    >
      <span
        className={cn(
          'absolute top-1/2 grid -translate-y-1/2 place-items-center rounded-full transition-[left,background-color] duration-500 ease-[cubic-bezier(0.68,-0.55,0.265,1.55)]',
          config.knob,
          isDark ? config.knobOffset : config.knobStart,
          isDark ? 'text-[#0f1714]' : 'text-white',
        )}
        style={{ backgroundColor: isDark ? '#f1f5f9' : '#f59e0b' }}
      >
        <ThemeSunIcon
          className={cn(
            'col-start-1 row-start-1 origin-center transition-all duration-400 ease-[cubic-bezier(0.68,-0.55,0.265,1.55)]',
            isDark ? 'rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100',
          )}
          size={config.sunIcon}
        />
        <Moon
          className={cn(
            'col-start-1 row-start-1 block shrink-0 origin-center transition-all duration-400 ease-[cubic-bezier(0.68,-0.55,0.265,1.55)]',
            isDark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-50 opacity-0',
          )}
          size={config.icon}
          strokeWidth={2.2}
        />
      </span>
    </button>
  );
}
