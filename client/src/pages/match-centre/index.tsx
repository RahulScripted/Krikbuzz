import { AskAI } from '@/components/ask-ai';
import { FanChat } from '@/components/fan-chat';
import { Graphs } from '@/components/graphs';
import { HeroBoard } from '@/components/hero-board';
import { InningsSummaries } from '@/components/innings-summary';
import { MatchHeader } from '@/components/match-header';
import { MatchInfo } from '@/components/match-info';
import { OverFeed } from '@/components/over-feed';
import { Overs } from '@/components/overs';
import { Predictions } from '@/components/predictions';
import { Scorecard } from '@/components/scorecard';
import { SidePanel } from '@/components/side-panel';
import { Squads } from '@/components/squads';
import type { Connection } from '@/lib/feed';
import type { Derived, MatchView } from '@/lib/match';
import { useAppSelector } from '@/store/hooks';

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
  const isAdmin = useAppSelector((s) => s.auth.user?.role === 'admin');

  return (
    <>
      <MatchHeader view={view} connection={connection} paused={paused} />

      <div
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
          {tab === 'chat' && <FanChat matchId={matchId} />}
          {tab === 'ask' && <AskAI matchId={matchId} />}
          {tab === 'info' && <MatchInfo view={view} />}
        </div>

        {isAdmin && <SidePanel view={view} derived={derived} matchId={matchId} />}
      </div>
      <InningsSummaries matchId={matchId} />
    </>
  );
}
