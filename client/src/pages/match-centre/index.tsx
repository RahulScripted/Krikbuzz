import { lazy, Suspense, useEffect } from 'react';
import { HeroBoard } from '@/components/hero-board';
import { InningsSummaries } from '@/components/innings-summary';
import { MatchHeader } from '@/components/match-header';
import { OverFeed } from '@/components/over-feed';
import { SidePanel } from '@/components/side-panel';
import type { Connection } from '@/lib/feed';
import type { Derived, MatchView } from '@/lib/match';
import { useAppSelector } from '@/store/hooks';

const FanChat = lazy(() => import('@/components/fan-chat').then((m) => ({ default: m.FanChat })));
const Graphs = lazy(() => import('@/components/graphs').then((m) => ({ default: m.Graphs })));
const MatchInfo = lazy(() => import('@/components/match-info').then((m) => ({ default: m.MatchInfo })));
const Overs = lazy(() => import('@/components/overs').then((m) => ({ default: m.Overs })));
const Predictions = lazy(() => import('@/components/predictions').then((m) => ({ default: m.Predictions })));
const Scorecard = lazy(() => import('@/components/scorecard').then((m) => ({ default: m.Scorecard })));
const Squads = lazy(() => import('@/components/squads').then((m) => ({ default: m.Squads })));
const Tournament = lazy(() => import('@/components/tournament').then((m) => ({ default: m.Tournament })));
const PastMatchCentre = lazy(() => import('@/components/tournament/PastMatchCentre').then((m) => ({ default: m.PastMatchCentre })));

const TabFallback = (
  <div className="space-y-3 rounded-lg border border-line bg-white p-4" role="status" aria-label="Loading tab">
    <div className="h-5 w-40 animate-pulse rounded bg-[#eef2ef]" />
    <div className="space-y-2">
      <div className="h-10 w-full animate-pulse rounded-lg bg-[#f4f6f5]" />
      <div className="h-10 w-full animate-pulse rounded-lg bg-[#f4f6f5]" />
      <div className="h-10 w-3/4 animate-pulse rounded-lg bg-[#f4f6f5]" />
    </div>
  </div>
);

interface Props {
  matchId: string;
  view: MatchView;
  derived: Derived;
  connection: Connection;
  paused: boolean;
}

/** Arranges match-centre sections based on the active tab. */
export function MatchCentrePage({ matchId, view, derived, connection, paused }: Props) {
  const tab = useAppSelector((s) => s.match.tab);
  const selectedPastMatchId = useAppSelector((s) => s.match.selectedPastMatchId);
  const isAdmin = useAppSelector((s) => s.auth.user?.role === 'admin');
  const viewingPastDetail = tab === 'past' && selectedPastMatchId != null;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  if (viewingPastDetail && selectedPastMatchId != null) {
    return (
      <Suspense fallback={TabFallback}>
        <PastMatchCentre fixtureId={selectedPastMatchId} matchId={matchId} view={view} derived={derived} />
      </Suspense>
    );
  }

  return (
    <>
      <MatchHeader view={view} connection={connection} paused={paused} />

      <main
        className={`grid gap-3 rounded-b-lg border border-t-0 border-line bg-white p-3 shadow-card lg:p-3.5 ${
          isAdmin ? 'lg:grid-cols-[minmax(0,1fr)_306px]' : ''
        }`}
        id="main"
      >
        <div className="flex min-w-0 flex-col gap-3 [&>*]:animate-fade-up">
          {tab === 'live' && (
            <>
              <HeroBoard view={view} derived={derived} />
              <OverFeed view={view} derived={derived} />
            </>
          )}
          <Suspense fallback={TabFallback}>
            {tab === 'scorecard' && (
              <>
                <HeroBoard view={view} derived={derived} />
                <Scorecard derived={derived} />
              </>
            )}
            {tab === 'squads' && <Squads view={view} />}
            {tab === 'overs' && <Overs view={view} derived={derived} />}
            {tab === 'graphs' && <Graphs view={view} derived={derived} />}
            {tab === 'predictions' && <Predictions derived={derived} matchId={matchId} />}
            {tab === 'tournament' && <Tournament view={view} derived={derived} defaultTab="overview" />}
            {tab === 'past' && <Tournament view={view} derived={derived} defaultTab="past" />}
            {tab === 'chat' && <FanChat matchId={matchId} />}
            {tab === 'info' && <MatchInfo view={view} />}
          </Suspense>
        </div>

        {isAdmin && <SidePanel view={view} derived={derived} matchId={matchId} />}
      </main>
      {tab !== 'past' && <InningsSummaries matchId={matchId} derived={derived} />}
    </>
  );
}
