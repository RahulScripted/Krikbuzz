import * as React from 'react';
import { Award, Crown, Medal } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LeaderboardRanking {
  userId: string;
  userName: string;
  rank: number;
  value: number;
  valueLabel?: string;
  avatar?: React.ReactNode;
}

interface LeaderboardPodiumProps extends React.HTMLAttributes<HTMLDivElement> {
  rankings: LeaderboardRanking[];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const PODIUM_STYLES: Record<
  number,
  { height: string; badge: string; ring: string; pillar: string; icon: typeof Crown }
> = {
  1: {
    height: 'h-24',
    badge: 'bg-amber-400 text-amber-950',
    ring: 'ring-2 ring-amber-400 bg-amber-50 text-amber-900',
    pillar: 'border-amber-200 bg-gradient-to-b from-amber-50 to-white',
    icon: Crown,
  },
  2: {
    height: 'h-18',
    badge: 'bg-slate-300 text-slate-900',
    ring: 'ring-2 ring-slate-300 bg-slate-50 text-slate-800',
    pillar: 'border-slate-200 bg-gradient-to-b from-slate-50 to-white',
    icon: Medal,
  },
  3: {
    height: 'h-14',
    badge: 'bg-orange-300 text-orange-950',
    ring: 'ring-2 ring-orange-300 bg-orange-50 text-orange-900',
    pillar: 'border-orange-200 bg-gradient-to-b from-orange-50 to-white',
    icon: Award,
  },
};

export function LeaderboardPodium({ rankings, className, ...props }: LeaderboardPodiumProps) {
  const top3 = [2, 1, 3]
    .map((rank) => rankings.find((item) => item.rank === rank))
    .filter((item): item is LeaderboardRanking => Boolean(item));

  if (top3.length === 0) return null;

  return (
    <div
      className={cn('grid grid-cols-3 items-end gap-2.5 pt-2 sm:gap-3', className)}
      aria-label="Top 3 podium"
      {...props}
    >
      {[2, 1, 3].map((slotRank) => {
        const entry = rankings.find((item) => item.rank === slotRank);
        if (!entry) return <div key={slotRank} aria-hidden="true" />;
        const style = PODIUM_STYLES[slotRank] ?? PODIUM_STYLES[3];
        const Icon = style.icon;
        return (
          <div key={entry.userId} className="flex min-w-0 flex-col items-center text-center">
            <div className="relative mb-2">
              {entry.avatar ? (
                <span
                  className={cn(
                    'grid size-12 place-items-center rounded-full p-1.5 shadow-sm sm:size-14',
                    style.ring,
                  )}
                >
                  {entry.avatar}
                </span>
              ) : (
                <span
                  className={cn(
                    'grid size-11 place-items-center rounded-full text-[0.78rem] font-extrabold shadow-sm sm:size-12',
                    style.ring,
                  )}
                >
                  {initials(entry.userName)}
                </span>
              )}
              <span
                className={cn(
                  'absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full text-[0.65rem] font-black shadow',
                  style.badge,
                )}
                aria-hidden="true"
              >
                <Icon size={11} />
              </span>
            </div>
            <p className="w-full truncate text-[0.78rem] font-bold text-ink">{entry.userName}</p>
            <p className="mb-1.5 text-[0.74rem] font-extrabold tabular-nums text-brand-dark">
              {entry.valueLabel ?? `${entry.value.toLocaleString()} pts`}
            </p>
            <div
              className={cn(
                'flex w-full items-center justify-center rounded-t-xl border border-b-0 text-[0.82rem] font-black text-muted',
                style.height,
                style.pillar,
              )}
            >
              #{entry.rank}
            </div>
          </div>
        );
      })}
    </div>
  );
}
