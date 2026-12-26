import { useState } from 'react';
import { playerPhoto } from '@/lib/playerPhoto';

interface Props {
  name: string;
  photo?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

const sizes = {
  sm: 'size-7 text-[0.6rem]',
  md: 'size-9 text-[0.8rem]',
  lg: 'size-11 text-[0.9rem]',
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/** Small cricket bat, used as the striker marker instead of a ring. */
export function BatIcon({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <g transform="rotate(-45 12 12)">
        <rect x="8.6" y="9.4" width="6.8" height="11" rx="2.2" />
        <rect x="10.7" y="2.8" width="2.6" height="6.4" rx="1.1" />
      </g>
    </svg>
  );
}

/** Player picture with an initials fallback. */
export function PlayerAvatar({ name, photo, size = 'sm' }: Props) {
  const [broken, setBroken] = useState(false);
  const src = photo ?? playerPhoto(name);

  if (src && !broken) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setBroken(true)}
        className={`shrink-0 rounded-full bg-line object-cover ring-1 ring-black/5 ${sizes[size]}`}
        loading="lazy"
        decoding="async"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-extrabold tracking-[0.02em] text-brand-dark ring-1 ring-black/5 ${sizes[size]}`}
    >
      {initials(name)}
    </span>
  );
}
