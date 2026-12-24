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

const TABS = ['Win Probability', 'Partnerships', 'Overs', 'Run Rate', 'Worm'] as const;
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
  const [tab, setTab] = useState<Tab>('Win Probability');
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
          {tab !== 'Partnerships' && (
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

        {tab === 'Win Probability' &&
          (points.length === 0 ? (
            <NoData team={teamShort(team)} what="data" />
          ) : target === null ? (
            <EmptyState
              compact
              title="No win probability yet"
              description="This chart fills in when the chase starts."
            />
          ) : (
            <LineChart
              key={`prob-${innings}-${points.length}`}
              pts={probPoints}
              maxX={maxOvers}
              maxY={100}
              yLabel="%"
              color="#009270"
              format={(p) => `${p.y}% ${teamShort(team)}`}
            />
          ))}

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
              {stands.map((s, i) => {
                const aShare = s.runs > 0 ? (s.aRuns / s.runs) * 100 : 0;
                const bShare = s.runs > 0 ? (s.bRuns / s.runs) * 100 : 0;
                const extrasShare = Math.max(0, 100 - aShare - bShare);
                return (
                  <li
                    key={`${s.a}-${s.b}-${i}`}
                    className="flex min-h-[88px] animate-fade-up items-center gap-2 border-b border-[#edf0ee] py-3 sm:gap-4 last:border-b-0"
                    style={{ animationDelay: `${i * 60}ms` }}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <PlayerAvatar name={s.a} size="lg" />
                      <div className="flex min-w-0 flex-col">
                        <PlayerName name={s.a} team={team} tone="ink" className="truncate text-[0.92rem]" />
                        <span className="text-[0.82rem] text-muted">{s.aRuns} ({s.aBalls})</span>
                      </div>
                    </div>

                    <div className="w-[28%] shrink-0 sm:w-[38%]">
                      <p className="text-center text-[0.92rem] font-extrabold tabular-nums">{s.runs} ({s.balls})</p>
                      <div className="mt-2 flex h-2.5 overflow-hidden rounded-sm bg-[#d8e1e8]">
                        <span className="bg-[#1596f5] transition-[width] duration-500 ease-out" style={{ width: `${aShare}%` }} />
                        <span className="bg-[#82c8fb] transition-[width] duration-500 ease-out" style={{ width: `${bShare}%` }} />
                        <span className="bg-[#d8e1e8]" style={{ width: `${extrasShare}%` }} />
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
                      <div className="flex min-w-0 flex-col">
                        <PlayerName name={s.b} team={team} tone="ink" className="truncate text-[0.92rem]" />
                        <span className="text-[0.82rem] text-muted">{s.bRuns} ({s.bBalls})</span>
                      </div>
                      <PlayerAvatar name={s.b} size="lg" />
                    </div>
                  </li>
                );
              })}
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
              pts={points.map((p) => ({ x: p.over, y: p.runRate, w: 0 }))}
              maxX={maxOvers}
              maxY={Math.max(10, ...points.map((p) => p.runRate))}
              yLabel="RPO"
              color="#1d4ed8"
              format={(p) => `${p.y} an over`}
            />
          ))}

        {tab === 'Worm' &&
          (points.length === 0 ? (
            <NoData team={teamShort(team)} what="data" />
          ) : (
            <LineChart
              key={`worm-${innings}-${points.length}`}
              pts={points.map((p) => ({ x: p.over, y: p.cumulative, w: p.wickets }))}
              maxX={maxOvers}
              maxY={Math.max(20, ...points.map((p) => p.cumulative))}
              yLabel="Runs"
              color="#009270"
              format={(p) => `${p.y} runs`}
            />
          ))}
      </section>
    </div>
  );
}
