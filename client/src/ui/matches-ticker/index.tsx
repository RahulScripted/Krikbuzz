import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import type { Derived, MatchView } from '@/lib/match';
import { teamShort } from '@/lib/stats';
import { useAppDispatch } from '@/store/hooks';
import { openPastMatch, setTab } from '@/store/matchSlice';
import { TeamBadge } from '@/ui/team-badge';

interface Props {
  view: MatchView | null;
  derived: Derived | null;
  paused: boolean;
}

/** Single strip under the header linking to the live match and a Past Matches dropdown. */
export function MatchesTicker({ view, derived, paused }: Props) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 8 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const { data: tournament } = useQuery({
    queryKey: ['tournament'],
    queryFn: () => api.tournament(),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const placeMenu = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setMenuPos({ top: rect.bottom + 4, left });
  };

  useLayoutEffect(() => {
    if (open) placeMenu();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (btnRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onResize = () => placeMenu();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open]);

  const teamAShort = view ? teamShort(view.detail.teamA) : 'RCB';
  const teamBShort = view ? teamShort(view.detail.teamB) : 'MI';
  const inn = derived?.state.current;
  const activeScore = inn
    ? `${teamShort(derived!.names[inn.battingTeam])} ${inn.runs}/${inn.wickets}`
    : 'Loading…';

  const statusTag = derived?.result ? 'RESULT' : paused ? 'PAUSED' : 'LIVE';
  const pastMatches = (tournament?.fixtures ?? []).filter((f) => f.status === 'completed').slice().reverse();

  return (
    <div className="relative z-40 bg-ticker text-[0.78rem] text-white" role="region" aria-label="Active and past matches">
      <div className="mx-auto flex min-h-9 w-full max-w-[1180px] items-stretch overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <span className="inline-flex shrink-0 items-center bg-ticker-dark px-3 py-2.5 text-[0.7rem] font-extrabold tracking-[0.06em] text-gray-200">
          MATCHES
        </span>

        <Link
          to="/"
          className="inline-flex shrink-0 items-center gap-[7px] whitespace-nowrap border-r border-white/10 px-3.5 py-2 text-gray-200 transition-colors hover:bg-white/10"
          onClick={() => {
            setOpen(false);
            dispatch(setTab('live'));
          }}
        >
          <strong>{teamAShort} vs {teamBShort}</strong>
          <span className="opacity-55">—</span>
          <span>{derived?.result ? 'Finished' : activeScore}</span>
          <span className="rounded-[3px] bg-danger px-1.5 py-0.5 text-[0.62rem] font-extrabold tracking-[0.04em] text-white">
            {statusTag}
          </span>
        </Link>

        {pastMatches.length > 0 && (
          <button
            ref={btnRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-haspopup="menu"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap border-r border-white/10 px-3.5 py-2 font-semibold text-gray-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            <span>Past Matches</span>
            <span className="rounded-[3px] bg-white/15 px-1.5 py-0.5 text-[0.62rem] font-extrabold text-gray-100">
              {pastMatches.length}
            </span>
            <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        )}
      </div>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{ top: menuPos.top, left: menuPos.left }}
          className="fixed z-[95] w-[min(320px,calc(100vw-16px))] overflow-hidden rounded-xl border border-line bg-white py-1 text-ink shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-line bg-[#f7faf8] px-3 py-1.5">
            <span className="text-[0.66rem] font-extrabold uppercase tracking-[0.08em] text-muted">
              Completed Matches
            </span>
            <button
              type="button"
              className="cursor-pointer text-[0.68rem] font-bold text-brand-dark hover:underline"
              onClick={() => {
                setOpen(false);
                dispatch(openPastMatch(null));
                navigate('/');
              }}
            >
              View all
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-[#eef2ef]">
            {pastMatches.map((m) => (
              <button
                key={m.id}
                type="button"
                role="menuitem"
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-brand-soft/35"
                onClick={() => {
                  setOpen(false);
                  dispatch(openPastMatch(m.id));
                  navigate(`/past/${m.id}`);
                }}
              >
                <div className="min-w-0">
                  <p className="text-[0.62rem] font-extrabold uppercase tracking-[0.05em] text-muted">
                    {m.label.replace('·', '|')}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs font-extrabold text-ink">
                    {m.teamA && <TeamBadge name={m.teamA} size="xs" />}
                    <span>{m.teamA ? teamShort(m.teamA) : 'TBD'}</span>
                    <span className="text-[10px] font-bold text-muted">vs</span>
                    {m.teamB && <TeamBadge name={m.teamB} size="xs" />}
                    <span>{m.teamB ? teamShort(m.teamB) : 'TBD'}</span>
                  </div>
                  {m.resultText && (
                    <p className="mt-0.5 truncate text-[0.68rem] font-bold text-brand-dark">{m.resultText}</p>
                  )}
                </div>
                <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-extrabold text-brand-dark">
                  View
                </span>
              </button>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
