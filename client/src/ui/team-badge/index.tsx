import { teamShort } from '@/lib/stats';
import { teamFallbackColor, teamLogoUrl } from '@/lib/teamLogos';

interface TeamBadgeProps {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZES = {
  xs: 'size-5 text-[8px]',
  sm: 'size-6 text-[9px]',
  md: 'size-8 text-[11px]',
  lg: 'size-12 text-sm',
  xl: 'size-20 text-2xl sm:size-24 sm:text-3xl',
};

/** Renders the official team SVG crest when available, falling back to a crisp short-code disc. */
export function TeamBadge({ name, size = 'sm', className = '' }: TeamBadgeProps) {
  const src = teamLogoUrl(name);
  const short = name.length <= 4 ? name.toUpperCase() : teamShort(name);
  const dim = SIZES[size];

  if (src) {
    return (
      <img
        src={src}
        alt={`${name} logo`}
        loading="lazy"
        draggable={false}
        className={`shrink-0 object-contain ${dim} ${className}`}
      />
    );
  }

  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-black leading-none text-white ${dim} ${className}`}
      style={{ background: teamFallbackColor(name) }}
      aria-label={`${name} badge`}
    >
      {short}
    </span>
  );
}
