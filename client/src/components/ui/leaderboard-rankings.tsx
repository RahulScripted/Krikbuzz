import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LeaderboardRankingItem {
  userId: string;
  rank: number;
  userName: string;
  byline?: string;
  value: number;
  displayed?: boolean;
}

interface LeaderboardRankingsProps extends React.HTMLAttributes<HTMLDivElement> {
  rankings: LeaderboardRankingItem[];
  currentUserId?: string;
  showPagination?: boolean;
  defaultPageSize?: number;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function LeaderboardRankings({
  rankings,
  currentUserId,
  showPagination = true,
  defaultPageSize = 10,
  className,
  ...props
}: LeaderboardRankingsProps) {
  const [page, setPage] = React.useState(0);
  const visible = React.useMemo(() => rankings.filter((r) => r.displayed !== false), [rankings]);
  const totalPages = Math.max(1, Math.ceil(visible.length / defaultPageSize));

  React.useEffect(() => {
    if (page >= totalPages) setPage(0);
  }, [page, totalPages]);

  const slice = showPagination
    ? visible.slice(page * defaultPageSize, (page + 1) * defaultPageSize)
    : visible;

  return (
    <div className={cn('space-y-2', className)} {...props}>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
        {slice.map((row) => {
          const isMe = Boolean(currentUserId && row.userId === currentUserId);
          return (
            <li
              key={row.userId}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 text-[0.84rem] transition-colors',
                isMe ? 'bg-brand-soft/60' : 'hover:bg-[#f8faf9]',
              )}
            >
              <span className="w-6 shrink-0 text-center text-[0.78rem] font-extrabold tabular-nums text-muted">
                {row.rank}
              </span>
              <span
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-full text-[0.68rem] font-extrabold',
                  isMe ? 'bg-brand text-white' : 'bg-[#eef2f0] text-ink',
                )}
                aria-hidden="true"
              >
                {initials(row.userName)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">
                  {row.userName}
                  {isMe && <span className="ml-1.5 text-[0.72rem] font-extrabold text-brand-dark">(you)</span>}
                </p>
                {row.byline && <p className="truncate text-[0.72rem] text-muted">{row.byline}</p>}
              </div>
              <span className="shrink-0 font-extrabold tabular-nums text-brand-dark">
                {row.value.toLocaleString()} pts
              </span>
            </li>
          );
        })}
      </ul>

      {showPagination && totalPages > 1 && (
        <div className="flex items-center justify-between pt-1 text-[0.76rem] text-muted">
          <span>
            Page {page + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              aria-label="Previous leaderboard page"
              className="inline-flex size-8 items-center justify-center rounded-md border border-line bg-white text-ink hover:border-brand disabled:opacity-40"
            >
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              aria-label="Next leaderboard page"
              className="inline-flex size-8 items-center justify-center rounded-md border border-line bg-white text-ink hover:border-brand disabled:opacity-40"
            >
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
