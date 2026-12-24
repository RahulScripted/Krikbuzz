import type { Derived, MatchView } from '@/lib/match';
import { teamShort } from '@/lib/stats';
import { useAppDispatch } from '@/store/hooks';
import { setTab } from '@/store/matchSlice';

interface Props {
  view: MatchView | null;
  derived: Derived | null;
  paused: boolean;
}

/** Single strip under the header. It only links to the live match. */
export function MatchesTicker({ view, derived, paused }: Props) {
  const dispatch = useAppDispatch();

  const teamAShort = view ? teamShort(view.detail.teamA) : 'BLR';
  const teamBShort = view ? teamShort(view.detail.teamB) : 'KOL';
  const inn = derived?.state.current;
  const activeScore = inn
    ? `${teamShort(derived!.names[inn.battingTeam])} ${inn.runs}/${inn.wickets}`
    : 'Loading…';

  const statusTag = derived?.result ? 'RESULT' : paused ? 'PAUSED' : 'LIVE';

  return (
    <div className="bg-ticker text-[0.78rem] text-white" role="region" aria-label="Active match">
      <div className="mx-auto flex min-h-9 w-full max-w-[1180px] items-stretch overflow-hidden">
        <span className="inline-flex shrink-0 items-center bg-ticker-dark px-3 py-2.5 text-[0.7rem] font-extrabold tracking-[0.06em] text-gray-200">
          MATCHES
        </span>

        <button
          type="button"
          className="inline-flex min-w-0 items-center gap-[7px] overflow-hidden text-ellipsis whitespace-nowrap px-3.5 py-2 text-gray-200 transition-colors hover:bg-white/10"
          data-active="true"
          onClick={() => dispatch(setTab('live'))}
        >
          <span
            className="size-2 shrink-0 rounded-full bg-gray-400 data-[live=true]:animate-dot data-[live=true]:bg-green-500"
            data-live={!paused && !derived?.result}
            aria-hidden="true"
          />
          <strong>{teamAShort} vs {teamBShort}</strong>
          <span className="opacity-55">—</span>
          <span>{derived?.result ? 'Finished' : activeScore}</span>
          <span className="rounded-[3px] bg-danger px-1.5 py-0.5 text-[0.62rem] font-extrabold tracking-[0.04em] text-white">
            {statusTag}
          </span>
        </button>
      </div>
    </div>
  );
}
