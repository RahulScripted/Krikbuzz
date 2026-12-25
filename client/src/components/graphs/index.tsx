import { useMemo, useState } from 'react';
import type { Derived, MatchView } from '@/lib/match';
import { buildOverSeries, teamShort } from '@/lib/stats';
import type { Ball } from '@/types/api';
import { PlayerAvatar } from '@/utilities/PlayerAvatar';
import { PlayerName } from '@/ui/player-profile';
import { SlideTabs } from '@/ui/slide-tabs';
import { EmptyState } from '@/ui/empty';
import { LineChart } from './components/LineChart';
import { ManhattanChart } from './components/ManhattanChart';

const TABS = ['Partnerships', 'Overs', 'Run Rate', 'Worm'] as const;
type Tab = (typeof TABS)[number];

const card = 'rounded-lg border border-line bg-white p-3.5';
function NoData({ team, what }: { team: string; what: string }) {
  return (
    <EmptyState
      compact
      title={`No ${what} yet`}
      description={`${team} has no data here. This chart fills in once the innings starts.`}
    />
  );
}

interface Stand {
  a: string;
  b: string;
  runs: number;
  balls: number;
  aRuns: number;
  aBalls: number;
  bRuns: number;
  bBalls: number;
}

/** Every stand of two batters in one innings. */
function partnershipsOf(balls: Ball[], innings: number): Stand[] {
  const list: Stand[] = [];
  let cur: Stand | null = null;
  for (const b of balls) {
    if (b.innings !== innings) continue;
    if (!cur || (b.batter.name !== cur.a && b.batter.name !== cur.b)) {
      cur = { a: b.batter.name, b: b.nonStriker.name, runs: 0, balls: 0, aRuns: 0, aBalls: 0, bRuns: 0, bBalls: 0 };
      list.push(cur);
    }
    cur.runs += b.runsBat + (b.extras?.runs ?? 0);
    if (b.isLegal) cur.balls += 1;
    if (b.batter.name === cur.a) {
      cur.aRuns += b.runsBat;
      if (b.extras?.type !== 'wide' && b.extras?.type !== 'penalty') cur.aBalls += 1;
    } else {
      cur.bRuns += b.runsBat;
      if (b.extras?.type !== 'wide' && b.extras?.type !== 'penalty') cur.bBalls += 1;
    }
    if (b.wicket) cur = null;
  }
  return list;
}

export function Graphs({ view, derived }: { view: MatchView; derived: Derived }) {
  const series = useMemo(() => buildOverSeries(view.balls), [view.balls]);
  const [tab, setTab] = useState<Tab>('Partnerships');
  const [picked, setPicked] = useState<number | null>(null);

  const teamOf = (innings: number) => {
    const c = derived.cards.find((x) => x.innings === innings);
    if (c) return derived.names[c.battingTeam];
    return derived.names[derived.cards[0]?.battingTeam === 'A' ? 'B' : 'A'];
  };
  const teams = ([1, 2] as const).map((i) => ({ i, team: teamOf(i) }));

  const innings = picked ?? derived.cards.at(-1)?.innings ?? 1;
  const points = series[innings as 1 | 2];
  const card1 = derived.cards.find((c) => c.innings === innings);
  const team = teamOf(innings);
  const oversPerInnings = derived.state.oversPerInnings;
  const maxOvers = Math.max(1, ...points.map((p) => p.over));
  const stands = useMemo(() => partnershipsOf(view.balls, innings), [view.balls, innings]);

  // The Worm shows both innings together, each as its own line.
  const wormSeries = ([1, 2] as const)
    .map((i) => ({
      pts: series[i].map((p) => ({ x: p.over, y: p.cumulative, w: p.wickets })),
      color: i === 1 ? '#009270' : '#1d4ed8',
      label: `${teamShort(teamOf(i))} (${i === 1 ? '1st Inn' : '2nd Inn'})`,
      format: (p: { y: number }) => `${p.y} runs`,
    }))
    .filter((s) => s.pts.length > 0);
  const wormMaxX = Math.max(1, ...wormSeries.flatMap((s) => s.pts.map((p) => p.x)));
  const wormMaxY = Math.max(20, ...wormSeries.flatMap((s) => s.pts.map((p) => p.y)));

  const target = card1?.target ?? null;
  const probPoints = points.map((p) => {
    if (target === null) return { x: p.over, y: 0, w: p.wickets };
    const ballsLeft = Math.max(1, oversPerInnings * 6 - p.over * 6);
    const need = Math.max(0, target - p.cumulative);
    const rrr = need / (ballsLeft / 6);
    const raw = 1 / (1 + Math.exp((rrr - p.runRate) * 0.9 + (need === 0 ? -8 : 0)));
    return { x: p.over, y: Math.round(Math.max(3, Math.min(97, raw * 100))), w: p.wickets };
  });

  return (
    <div className="flex flex-col gap-3">
      <SlideTabs ariaLabel="Graph type" value={tab} onChange={(id) => setTab(id as Tab)} tabs={TABS.map((t) => ({ id: t, label: t }))} />

      <section className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[0.95rem] font-extrabold text-gray-900">{tab}</h2>
          {tab !== 'Partnerships' && tab !== 'Worm' && (
            <SlideTabs
              ariaLabel="Team"
              size="sm"
              value={String(innings)}
              onChange={(id) => setPicked(Number(id))}
              tabs={teams.map(({ i, team: name }) => ({
                id: String(i),
                label: `${teamShort(name)} (${i === 1 ? '1st Inn' : '2nd Inn'})`,
              }))}
            />
          )}
        </div>

        {tab === 'Partnerships' &&
          (stands.length === 0 ? (
            <NoData team={teamShort(team)} what="data" />
          ) : (
            <>
            <div className="mb-2 inline-flex rounded-lg bg-[#f1f3f4] p-1" role="tablist" aria-label="Partnership innings">
              {teams.map(({ i, team: name }) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={innings === i}
                  onClick={() => setPicked(i)}
                  className={`min-h-9 rounded-md px-3 text-[0.8rem] font-semibold transition-colors ${
                    innings === i
                      ? 'bg-white text-ink shadow-[0_1px_2px_rgba(16,24,40,0.12)]'
                      : 'bg-transparent text-muted hover:bg-white/60 hover:text-ink'
                  }`}
                >
                  {teamShort(name)} ({i === 1 ? '1st Inn' : '2nd Inn'})
                </button>
              ))}
            </div>
            <ul className="flex flex-col">
              {(() => {
                const maxContribution = Math.max(1, ...stands.flatMap((stand) => [stand.aRuns, stand.bRuns]));
                return stands.map((s, i) => {
                  const aWidth = s.aRuns > 0 ? Math.max(2, (s.aRuns / maxContribution) * 50) : 0;
                  const bWidth = s.bRuns > 0 ? Math.max(2, (s.bRuns / maxContribution) * 50) : 0;
                  return (
                    <li
                      key={`${s.a}-${s.b}-${i}`}
                      className="flex min-h-[76px] animate-fade-up items-center gap-2 py-2.5 sm:gap-4"
                      style={{ animationDelay: `${i * 60}ms` }}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <PlayerAvatar name={s.a} size="lg" />
                        <div className="flex min-w-0 flex-col">
                          <PlayerName name={s.a} team={team} tone="ink" className="truncate text-[0.9rem] font-semibold" />
                          <span className="text-[0.8rem] tabular-nums text-muted">{s.aRuns} ({s.aBalls})</span>
                        </div>
                      </div>

                      <div className="w-[30%] shrink-0 sm:w-[38%]">
                        <p className="text-center text-[0.9rem] font-extrabold tabular-nums text-ink">{s.runs} ({s.balls})</p>
                        <div className="relative mt-2 h-2.5 w-full">
                          <span
                            className="absolute inset-y-0 right-[calc(50%+1px)] rounded-l-full bg-[#0b84f3] transition-[width] duration-500 ease-out"
                            style={{ width: `${aWidth}%` }}
                            title={`${s.a}: ${s.aRuns} of ${s.runs}`}
                          />
                          <span
                            className="absolute inset-y-0 left-[calc(50%+1px)] rounded-r-full bg-[#7cc4fa] transition-[width] duration-500 ease-out"
                            style={{ width: `${bWidth}%` }}
                            title={`${s.b}: ${s.bRuns} of ${s.runs}`}
                          />
                        </div>
                      </div>

                      <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5 text-right">
                        <div className="flex min-w-0 flex-col">
                          <PlayerName name={s.b} team={team} tone="ink" className="truncate text-[0.9rem] font-semibold" />
                          <span className="text-[0.8rem] tabular-nums text-muted">{s.bRuns} ({s.bBalls})</span>
                        </div>
                        <PlayerAvatar name={s.b} size="lg" />
                      </div>
                    </li>
                  );
                });
              })()}
            </ul>
            </>
          ))}

        {tab === 'Overs' &&
          (points.length === 0 ? (
            <NoData team={teamShort(team)} what="data" />
          ) : (
            <ManhattanChart
              key={`overs-${innings}-${points.length}`}
              pts={points}
              maxOvers={maxOvers}
              maxRuns={Math.max(12, ...points.map((p) => p.runs))}
            />
          ))}

        {tab === 'Run Rate' &&
          (points.length === 0 ? (
            <NoData team={teamShort(team)} what="data" />
          ) : (
            <LineChart
              key={`rr-${innings}-${points.length}`}
              series={[{ pts: points.map((p) => ({ x: p.over, y: p.runRate, w: 0 })), color: '#1d4ed8', format: (p) => `${p.y} an over` }]}
              maxX={maxOvers}
              maxY={Math.max(10, ...points.map((p) => p.runRate))}
            />
          ))}

        {tab === 'Worm' &&
          (wormSeries.length === 0 ? (
            <NoData team={teamShort(team)} what="data" />
          ) : (
            <>
              <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1" aria-label="Worm legend">
                {wormSeries.map((s) => (
                  <span key={s.label} className="inline-flex items-center gap-1.5 text-[0.78rem] font-semibold text-ink">
                    <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                    {s.label}
                  </span>
                ))}
              </div>
              <LineChart
                key={`worm-${series[1].length}-${series[2].length}`}
                series={wormSeries}
                maxX={wormMaxX}
                maxY={wormMaxY}
              />
            </>
          ))}
      </section>
    </div>
  );
}
