import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trophy, Lock } from 'lucide-react';
import { MATCH_TABS } from '@/components/match-header/data/tabs';
import { InningsTable } from '@/components/scorecard/components/InningsTable';
import { api } from '@/lib/api';
import { OverStrip } from '@/components/over-feed/components/OverStrip';
import { byOver, type Derived, type MatchView } from '@/lib/match';
import { teamShort } from '@/lib/stats';
import type { MatchTab } from '@/types/api';
import { SlideTabs } from '@/ui/slide-tabs';
import { TeamBadge } from '@/ui/team-badge';
import { PlayerAvatar } from '@/utilities/PlayerAvatar';
import { FanChat } from '@/components/fan-chat';
import { Graphs } from '@/components/graphs';
import { MatchInfo } from '@/components/match-info';
import { Overs } from '@/components/overs';
import { Predictions } from '@/components/predictions';
import { ServerErrorPage } from '@/pages/server-error';
import { Squads } from '@/components/squads';
import type { Ball } from '@/types/api';
import { Tournament } from './index';

function scoreLabel(runs: number | null, wickets: number | null, overs: number | null): string {
  if (runs == null) return '—';
  return `${runs}${wickets != null ? `/${wickets}` : ''}${overs != null ? `(${overs})` : ''}`;
}

function ballChip(b: { runsBat: number; extrasType: string | null; extrasRuns: number; wicket: string | null }) {
  if (b.wicket) return { label: 'W', cls: 'bg-[#e32636] text-white' };
  if (b.extrasType === 'wide') return { label: `${b.extrasRuns}wd`, cls: 'bg-[#fef3c7] text-[#92400e]' };
  if (b.extrasType === 'noball') return { label: `${b.runsBat + b.extrasRuns}nb`, cls: 'bg-[#fef3c7] text-[#92400e]' };
  if (b.runsBat === 6) return { label: '6', cls: 'bg-[#0b8a57] text-white' };
  if (b.runsBat === 4) return { label: '4', cls: 'bg-[#2563eb] text-white' };
  return { label: String(b.runsBat + (b.extrasRuns ?? 0)), cls: 'bg-[#eef1ef] text-ink' };
}

/**
 * Full Match Centre experience for a completed past match, reusing the exact
 * same header + nav tabs (Info -> Chat) as a live match.
 */
export function PastMatchCentre({
  fixtureId,
  matchId,
  view,
  derived,
}: {
  fixtureId: number;
  matchId: string;
  view: MatchView;
  derived: Derived;
}) {
  const [pastTab, setPastTab] = useState<MatchTab>('live');
  const [selectedInnings, setSelectedInnings] = useState<1 | 2 | null>(null);
  const [selectedOver, setSelectedOver] = useState<number | null>(null);

  const query = useQuery({
    queryKey: ['fixture-details', fixtureId],
    queryFn: () => api.fixtureDetails(fixtureId),
    staleTime: 60_000,
  });

  const data = query.data;
  const fixture = data?.fixture;
  const cards = data?.cards ?? [];
  const activeInnings = selectedInnings ?? cards[0]?.innings ?? 1;
  const activeCard = cards.find((c) => c.innings === activeInnings) ?? cards[0];

  const groupedOvers = useMemo(() => {
    const map = new Map<number, NonNullable<typeof data>['balls']>();
    for (const b of data?.balls ?? []) {
      if (b.innings !== activeInnings) continue;
      const list = map.get(b.over) ?? [];
      list.push(b);
      map.set(b.over, list);
    }
    return [...map.entries()].sort((a, b) => b[0] - a[0]);
  }, [data?.balls, activeInnings]);

  // Build a MatchView & Derived compatible snapshot for this past match so Info,
  // Squads, Overs, Graphs, Predictions, and Chat work seamlessly with its teams & real balls.
  const pastView = useMemo<MatchView>(() => {
    if (!fixture || !data) return view;
    const teamA = fixture.teamA ?? view.detail.teamA;
    const teamB = fixture.teamB ?? view.detail.teamB;
    const playerTeamById = new Map<number, 'A' | 'B'>();
    for (const p of data.squads.A) playerTeamById.set(p.id, 'A');
    for (const p of data.squads.B) playerTeamById.set(p.id, 'B');
    const playerIdByName = new Map<string, number>();
    for (const p of [...data.squads.A, ...data.squads.B]) playerIdByName.set(p.name, p.id);

    const innRuns = { 1: 0, 2: 0 };
    const innWkts = { 1: 0, 2: 0 };
    const innLegal = { 1: 0, 2: 0 };
    const pastBalls: Ball[] = data.balls.map((b) => {
      const inn = b.innings;
      innRuns[inn] += b.runsBat + (b.extrasRuns ?? 0);
      if (b.wicket) innWkts[inn] += 1;
      if (b.isLegal) innLegal[inn] += 1;
      const batterId = playerIdByName.get(b.batterName) ?? 0;
      const bowlerId = playerIdByName.get(b.bowlerName) ?? 0;
      const batTeam = playerTeamById.get(batterId) === 'B' ? teamB : teamA;
      const ov = `${Math.floor(innLegal[inn] / 6)}.${innLegal[inn] % 6}`;
      const rr = innLegal[inn] > 0 ? Number(((innRuns[inn] / innLegal[inn]) * 6).toFixed(2)) : 0;
      return {
        type: 'ball',
        matchId,
        seq: b.seq,
        cycle: fixture.cycle ?? fixture.id,
        innings: inn,
        over: b.over,
        ballInOver: b.ballInOver,
        isLegal: b.isLegal,
        runsBat: b.runsBat,
        extras: b.extrasType ? { type: b.extrasType, runs: b.extrasRuns } : null,
        wicket: b.wicket ? { type: b.wicket, playerId: batterId, playerName: b.batterName } : null,
        batter: { id: batterId, name: b.batterName },
        nonStriker: { id: batterId, name: b.batterName },
        bowler: { id: bowlerId, name: b.bowlerName, bowlingStyle: b.bowlerStyle },
        battingTeam: batTeam,
        freeHit: false,
        score: {
          runs: innRuns[inn],
          wickets: innWkts[inn],
          overs: ov,
          runRate: rr,
          target: inn === 2 ? innRuns[1] + 1 : null,
        },
        createdAt: new Date().toISOString(),
      };
    });

    return {
      ...view,
      balls: pastBalls,
      detail: {
        ...view.detail,
        teamA,
        teamB,
        squads: {
          [teamA]: data.squads.A,
          [teamB]: data.squads.B,
        },
      },
    };
  }, [fixture, data, view, matchId]);

  const pastDerived = useMemo<Derived>(() => {
    if (!fixture || !data) return derived;
    const teamA = fixture.teamA ?? derived.names.A;
    const teamB = fixture.teamB ?? derived.names.B;
    return {
      ...derived,
      cards: data.cards,
      names: { A: teamA, B: teamB },
      result: fixture.resultText ?? derived.result,
      state: {
        ...derived.state,
        cycle: fixture.cycle ?? fixture.id,
        done: true,
        squads: {
          A: data.squads.A.map((p, i) => ({ id: p.id, name: p.name, team: 'A', battingOrder: i + 1, bowlingStyle: p.bowlingStyle, battingHand: p.battingHand })),
          B: data.squads.B.map((p, i) => ({ id: p.id, name: p.name, team: 'B', battingOrder: i + 1, bowlingStyle: p.bowlingStyle, battingHand: p.battingHand })),
        },
      },
    };
  }, [fixture, data, derived]);

  if (query.isLoading) {
    return (
      <div className="flex flex-col" role="status" aria-label="Loading past match">
        <div className="rounded-t-lg border border-b-0 border-line bg-white px-3.5 pt-3 shadow-card">
          <div className="h-6 w-64 animate-pulse rounded bg-[#eef2ef]" />
          <div className="mt-2 h-3.5 w-48 animate-pulse rounded bg-[#f2f5f3]" />
          <div className="mt-3 flex gap-2 border-b border-line pb-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-8 w-20 shrink-0 animate-pulse rounded-full bg-[#eef2ef]" />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-b-lg border border-t-0 border-line bg-white p-3.5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line p-5">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="size-8 animate-pulse rounded-full bg-[#eef2ef]" />
                <div className="h-5 w-32 animate-pulse rounded bg-[#eef2ef]" />
              </div>
              <div className="flex items-center gap-3">
                <div className="size-8 animate-pulse rounded-full bg-[#eef2ef]" />
                <div className="h-5 w-32 animate-pulse rounded bg-[#eef2ef]" />
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-line bg-[#fbfcfb] px-4 py-3">
              <div className="size-11 animate-pulse rounded-full bg-[#eef2ef]" />
              <div className="space-y-1.5">
                <div className="h-2.5 w-24 animate-pulse rounded bg-[#eef2ef]" />
                <div className="h-4 w-28 animate-pulse rounded bg-[#eef2ef]" />
              </div>
            </div>
          </div>
          <div className="space-y-2 rounded-2xl border border-line p-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 w-full animate-pulse rounded bg-[#f4f6f5]" />
            ))}
          </div>
        </div>
        <span className="sr-only">Loading past match…</span>
      </div>
    );
  }

  if (query.isError || !data || !fixture) {
    return <ServerErrorPage />;
  }

  const teamAName = fixture.teamA ?? 'Team A';
  const teamBName = fixture.teamB ?? 'Team B';
  const otherTeam = activeCard?.battingTeam === 'A' ? 'B' : 'A';
  const battingSquad = activeCard ? data.squads[activeCard.battingTeam] : [];
  const bowlingSquad = activeCard ? data.squads[otherTeam] : [];
  const didNotBat = activeCard
    ? battingSquad.filter((p) => !activeCard.batting.some((b) => b.playerId === p.id)).map((p) => p.name)
    : [];

  return (
    <>
      {/* Exact same MatchHeader structure & nav tabs as the live match */}
      <div className="rounded-t-lg border border-b-0 border-line bg-white px-3.5 pt-3 shadow-card">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[clamp(1.18rem,2.8vw,1.55rem)] font-extrabold leading-tight tracking-[-0.02em] text-gray-900">
              {teamAName} vs {teamBName}
            </h1>
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[0.65rem] font-extrabold uppercase tracking-[0.06em] text-brand-dark">
              Completed
            </span>
          </div>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.8rem] text-muted">
            <span>Krikbuzz Live Championship 2026 | {fixture.label.replace('·', '|')}</span>
          </p>
          <p className="text-[0.8rem] text-muted">Format: {view.detail.oversPerInnings} overs</p>
        </div>

        <SlideTabs
          ariaLabel="Info, Live, Scorecard, Squads, Overs, Graphs, Predictions, Tournament, Chat"
          variant="plain"
          className="mt-2 w-full flex-nowrap items-center gap-1 overflow-x-auto border-b border-line pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          value={pastTab}
          onChange={(id) => setPastTab(id as MatchTab)}
          tabs={MATCH_TABS.map(({ id, label, icon: Icon }) => ({
            id,
            label: (
              <>
                <Icon size={15} aria-hidden="true" />
                <span>{label}</span>
              </>
            ),
          }))}
        />
      </div>

      <div className="flex flex-col gap-3 rounded-b-lg border border-t-0 border-line bg-white p-3 shadow-card lg:p-3.5" id="main">
        {pastTab === 'live' && (
          <>
            {/* Clean summary hero: scores + Player of the Match */}
            <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-6">
                <div className="flex flex-col gap-3">
                  <div className={`flex items-center gap-3 ${fixture.winner === teamAName ? 'opacity-100' : 'opacity-70'}`}>
                    <TeamBadge name={teamAName} size="md" />
                    <span className="w-12 text-sm font-extrabold text-ink">{teamShort(teamAName)}</span>
                    <span className="text-lg font-black tabular-nums text-ink">
                      {scoreLabel(fixture.homeRuns, fixture.homeWickets, fixture.homeOvers)}
                    </span>
                  </div>
                  <div className={`flex items-center gap-3 ${fixture.winner === teamBName ? 'opacity-100' : 'opacity-70'}`}>
                    <TeamBadge name={teamBName} size="md" />
                    <span className="w-12 text-sm font-extrabold text-ink">{teamShort(teamBName)}</span>
                    <span className="text-lg font-black tabular-nums text-ink">
                      {scoreLabel(fixture.awayRuns, fixture.awayWickets, fixture.awayOvers)}
                    </span>
                  </div>
                  {fixture.resultText && (
                    <p className="text-xs font-extrabold text-brand-dark">{fixture.resultText}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-line bg-[#fbfcfb] px-4 py-3">
                  {fixture.mvpName ? <PlayerAvatar name={fixture.mvpName} size="lg" /> : <Trophy size={24} className="text-brand" />}
                  <div className="min-w-0">
                    <p className="text-[0.62rem] font-extrabold uppercase tracking-[0.08em] text-muted">Player of the Match</p>
                    <p className="truncate text-sm font-extrabold text-ink">{fixture.mvpName ?? 'TBD'}</p>
                    {fixture.mvpStat && <p className="truncate text-xs font-bold tabular-nums text-brand-dark">{fixture.mvpStat}</p>}
                  </div>
                </div>
              </div>
            </section>

            {/* Ball-by-ball commentary */}
            <section className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-ink">Ball-by-ball Commentary</h2>
                {cards.length > 1 && (
                  <SlideTabs
                    ariaLabel="Commentary innings"
                    size="sm"
                    value={String(activeInnings)}
                    onChange={(id) => setSelectedInnings(Number(id) as 1 | 2)}
                    tabs={cards.map((c) => ({
                      id: String(c.innings),
                      label: `${teamShort(c.battingTeam === 'A' ? teamAName : teamBName)} ${c.runs}/${c.wickets} (${c.overs})`,
                    }))}
                  />
                )}
              </div>
              {groupedOvers.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">No ball-by-ball history retained for this match.</p>
              ) : (() => {
                const overNums = [...groupedOvers].map(([n]) => n).sort((a, b) => a - b);
                const activeOverNum = selectedOver && overNums.includes(selectedOver)
                  ? selectedOver
                  : overNums[overNums.length - 1];
                const activeOverEntry = groupedOvers.find(([n]) => n === activeOverNum) ?? groupedOvers[0];
                const [overNum, balls] = activeOverEntry;
                const overRuns = balls.reduce((acc, b) => acc + b.runsBat + (b.extrasRuns ?? 0), 0);
                const overWkts = balls.filter((b) => b.wicket).length;
                return (
                  <div className="space-y-3">
                    <div className="overflow-hidden rounded-xl border border-line">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#f4f6f5] px-3 py-2 text-xs font-extrabold">
                        <span className="text-ink">Over {overNum}</span>
                        <span className="text-muted">
                          {overRuns} run{overRuns === 1 ? '' : 's'}{overWkts > 0 ? ` | ${overWkts} wkt${overWkts === 1 ? '' : 's'}` : ''}
                        </span>
                      </div>
                      <ul className="divide-y divide-[#eef2ef] bg-white">
                        {[...balls].reverse().map((b) => {
                          const chip = ballChip(b);
                          const toneClass = b.wicket
                            ? 'font-bold text-danger'
                            : b.runsBat === 4 || b.runsBat === 6
                              ? 'font-bold text-brand-dark'
                              : 'text-ink';
                          return (
                            <li key={b.seq} className="flex items-start gap-2.5 px-3 py-2 text-xs">
                              <span className="w-8 shrink-0 pt-0.5 font-extrabold tabular-nums text-muted">
                                {b.over - 1}.{b.ballInOver}
                              </span>
                              <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-extrabold ${chip.cls}`}>
                                {chip.label}
                              </span>
                              <div className="min-w-0 flex-1 pt-0.5">
                                <p className={toneClass}>
                                  {b.commentary || `${b.bowlerName} to ${b.batterName}`}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                      <div className="border-t border-[#eef2ef] bg-white px-3 py-2 text-xs font-semibold text-ink">
                        {balls[0]?.bowlerName} {balls[0]?.bowlerStyle ? `(${balls[0].bowlerStyle})` : ''} — {overRuns} run{overRuns === 1 ? '' : 's'}{overWkts > 0 ? `, ${overWkts} wkt${overWkts === 1 ? '' : 's'}` : ''}
                      </div>
                    </div>

                    <div className="pt-1">
                      <p className="text-[0.68rem] font-extrabold uppercase tracking-[0.06em] text-muted">Overs</p>
                      <OverStrip
                        total={view.detail.oversPerInnings}
                        overs={byOver(pastView.balls)}
                        innings={activeInnings}
                        selected={activeOverNum}
                        onPick={(n) => setSelectedOver(n)}
                      />
                    </div>
                  </div>
                );
              })()}
            </section>
          </>
        )}

        {pastTab === 'scorecard' && (
          <section className="rounded-2xl border border-line bg-white p-3.5 shadow-card">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-ink">Scorecard</h2>
              {cards.length > 1 && (
                <SlideTabs
                  ariaLabel="Scorecard innings"
                  value={String(activeInnings)}
                  onChange={(id) => setSelectedInnings(Number(id) as 1 | 2)}
                  tabs={cards.map((c) => ({
                    id: String(c.innings),
                    label: `${teamShort(c.battingTeam === 'A' ? teamAName : teamBName)} ${c.runs}/${c.wickets} (${c.overs})`,
                  }))}
                />
              )}
            </div>
            {activeCard && (
              <InningsTable
                card={activeCard}
                team={activeCard.battingTeam === 'A' ? teamAName : teamBName}
                opponent={otherTeam === 'A' ? teamAName : teamBName}
                squad={battingSquad.map((p) => p.name)}
                fielders={bowlingSquad.map((p) => p.name)}
                didNotBat={didNotBat}
              />
            )}
          </section>
        )}

        {pastTab === 'info' && <MatchInfo view={pastView} />}
        {pastTab === 'squads' && <Squads view={pastView} />}
        {pastTab === 'overs' && <Overs view={pastView} derived={pastDerived} />}
        {pastTab === 'graphs' && <Graphs view={pastView} derived={pastDerived} />}
        {pastTab === 'predictions' && (
          <div className="flex w-full flex-col gap-2.5">
            <div className="flex w-full items-center justify-between rounded-xl border border-line bg-[#f7faf8] px-3.5 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-muted">
                <Lock size={13} aria-hidden="true" />
                Predictions &amp; fan polling closed
              </span>
              <span className="rounded-full bg-[#eef1ef] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-muted">
                Match already ended
              </span>
            </div>
            <Predictions derived={pastDerived} matchId={matchId} readOnly />
          </div>
        )}
        {pastTab === 'tournament' && <Tournament view={pastView} derived={pastDerived} defaultTab="overview" />}
        {pastTab === 'chat' && (
          <div className="flex w-full flex-col gap-2.5">
            <div className="flex w-full items-center justify-between rounded-xl border border-line bg-[#f7faf8] px-3.5 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-muted">
                <Lock size={13} aria-hidden="true" />
                Chat closed (read-only)
              </span>
              <span className="rounded-full bg-[#eef1ef] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-muted">
                Match already ended
              </span>
            </div>
            <FanChat matchId={matchId} readOnly />
          </div>
        )}
      </div>
    </>
  );
}
