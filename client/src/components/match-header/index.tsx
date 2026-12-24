import type { Connection } from '@/lib/feed';
import type { MatchView } from '@/lib/match';
import type { MatchTab } from '@/types/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setTab } from '@/store/matchSlice';
import { SlideTabs } from '@/ui/slide-tabs';
import { MATCH_TABS } from './data/tabs';

interface Props {
  view: MatchView;
  connection: Connection;
  paused: boolean;
}

export function MatchHeader({ view, connection, paused }: Props) {
  const dispatch = useAppDispatch();
  const activeTab = useAppSelector((s) => s.match.tab);
  const { detail } = view;

  return (
    <div className="rounded-t-lg border border-b-0 border-line bg-white px-3.5 pt-3 shadow-card">
      <div className="flex flex-col gap-1">
        <h1 className="text-[clamp(1.18rem,2.8vw,1.55rem)] font-extrabold leading-tight tracking-[-0.02em] text-gray-900">
          {detail.teamA} vs {detail.teamB}
        </h1>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.8rem] text-muted">
          <span>Krikbuzz Live Championship 2026</span>
          <span className="opacity-50" aria-hidden="true">
            |
          </span>
          <span className="font-bold text-gray-700">Match {detail.cycle}</span>
        </p>
        <p className="text-[0.8rem] text-muted">Format: {detail.oversPerInnings} overs</p>
      </div>

      <SlideTabs
        ariaLabel="Info, Live, Scorecard, Squads, Overs, Graphs, Predictions, Chat, Ask AI"
        variant="plain"
        className="mt-2 flex flex-wrap items-center gap-1 border-b border-line pb-1"
        value={activeTab}
        onChange={(id) => dispatch(setTab(id as MatchTab))}
        tabs={MATCH_TABS.map(({ id, label, icon: Icon }) => ({
          id,
          label: <><Icon size={15} aria-hidden="true" /><span>{label}</span></>,
        }))}
      />
    </div>
  );
}
