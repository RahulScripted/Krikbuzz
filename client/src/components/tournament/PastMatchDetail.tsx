import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Trophy } from 'lucide-react';
import { InningsTable } from '@/components/scorecard/components/InningsTable';
import { api } from '@/lib/api';
import { teamShort } from '@/lib/stats';
import { SlideTabs } from '@/ui/slide-tabs';
import { TeamBadge } from '@/ui/team-badge';
import { PlayerAvatar } from '@/utilities/PlayerAvatar';

function scoreLabel(runs: number | null, wickets: number | null, overs: number | null): string {
  if (runs == null) return '—';
  return `${runs}${wickets != null ? `/${wickets}` : ''}${overs != null ? ` (${overs})` : ''}`;
}

function ballChip(b: { runsBat: number; extrasType: string | null; extrasRuns: number; wicket: string | null }) {
  if (b.wicket) return { label: 'W', cls: 'bg-[#e32636] text-white' };
  if (b.extrasType === 'wide') return { label: `${b.extrasRuns}wd`, cls: 'bg-[#fef3c7] text-[#92400e]' };
  if (b.extrasType === 'noball') return { label: `${b.runsBat + b.extrasRuns}nb`, cls: 'bg-[#fef3c7] text-[#92400e]' };
  if (b.runsBat === 6) return { label: '6', cls: 'bg-[#0b8a57] text-white' };
  if (b.runsBat === 4) return { label: '4', cls: 'bg-[#2563eb] text-white' };
  return { label: String(b.runsBat + (b.extrasRuns ?? 0)), cls: 'bg-[#eef1ef] text-ink' };
}

export function PastMatchDetail({ fixtureId, onBack }: { fixtureId: number; onBack: () => void }) {
  const [selectedInnings, setSelectedInnings] = useState<1 | 2 | null>(null);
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

  if (query.isLoading) {
    return (
      <div className="space-y-3">
        <button type="button" onClick={onBack} className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-brand-dark hover:underline">
          <ArrowLeft size={14} /> Back to Past Matches
        </button>
        <div className="h-64 animate-pulse rounded-2xl border border-line bg-[#f6f8f7]" role="status" aria-label="Loading match details" />
      </div>
    );
  }

  if (query.isError || !data || !fixture) {
    return (
      <div className="rounded-2xl border border-line bg-white p-6 text-center shadow-card">
        <p className="text-sm font-bold text-ink">Could not load match details.</p>
        <button type="button" onClick={onBack} className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white">
          <ArrowLeft size={14} /> Back to Past Matches
        </button>
      </div>
    );
  }

  const teamAName = fixture.teamA ?? 'Team A';
  const teamBName = fixture.teamB ?? 'Team B';
  const names = { A: teamAName, B: teamBName };
  const otherTeam = activeCard?.battingTeam === 'A' ? 'B' : 'A';
  const battingSquad = activeCard ? data.squads[activeCard.battingTeam] : [];
  const bowlingSquad = activeCard ? data.squads[otherTeam] : [];
  const didNotBat = activeCard
    ? battingSquad.filter((p) => !activeCard.batting.some((b) => b.playerId === p.id)).map((p) => p.name)
    : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-bold text-ink hover:border-brand/40 hover:text-brand-dark"
        >
          <ArrowLeft size={14} /> Back to Past Matches
        </button>
        <span className="text-xs font-extrabold uppercase tracking-[0.06em] text-muted">
          {fixture.label.replace('·', '|')}
        </span>
      </div>

      {/* Clean Past Match Summary Header: scores + Player of the Match */}
      <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex flex-col gap-3">
            <div className={`flex items-center gap-3 ${fixture.winner === teamAName ? 'opacity-100' : 'opacity-70'}`}>
              <TeamBadge name={teamAName} size="md" />
              <span className="w-12 text-sm font-extrabold text-ink">{teamShort(teamAName)}</span>
              <span className="text-lg font-black tabular-nums text-ink">
                {scoreLabel(fixture.homeRuns, fixture.homeWickets, fixture.homeOvers).replace(' ', '')}
              </span>
            </div>
            <div className={`flex items-center gap-3 ${fixture.winner === teamBName ? 'opacity-100' : 'opacity-70'}`}>
              <TeamBadge name={teamBName} size="md" />
              <span className="w-12 text-sm font-extrabold text-ink">{teamShort(teamBName)}</span>
              <span className="text-lg font-black tabular-nums text-ink">
                {scoreLabel(fixture.awayRuns, fixture.awayWickets, fixture.awayOvers).replace(' ', '')}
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

      {/* Innings Switcher */}
      {cards.length > 0 && (
        <section className="rounded-2xl border border-line bg-white p-3.5 shadow-card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-ink">Scorecard</h3>
            {cards.length > 1 && (
              <SlideTabs
                ariaLabel="Match innings"
                value={String(activeInnings)}
                onChange={(id) => setSelectedInnings(Number(id) as 1 | 2)}
                tabs={cards.map((c) => ({
                  id: String(c.innings),
                  label: `${teamShort(names[c.battingTeam])} ${c.runs}/${c.wickets} (${c.overs})`,
                }))}
              />
            )}
          </div>
          {activeCard && (
            <InningsTable
              card={activeCard}
              team={names[activeCard.battingTeam]}
              opponent={names[otherTeam as 'A' | 'B']}
              squad={battingSquad.map((p) => p.name)}
              fielders={bowlingSquad.map((p) => p.name)}
              didNotBat={didNotBat}
            />
          )}
        </section>
      )}

      {/* Ball-by-ball Commentary */}
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card">
        <h3 className="mb-3 text-base font-extrabold text-ink">Ball-by-ball Commentary</h3>
        {groupedOvers.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No ball-by-ball history retained for this match.</p>
        ) : (
          <div className="space-y-3">
            {groupedOvers.map(([overNum, balls]) => {
              const overRuns = balls.reduce((acc, b) => acc + b.runsBat + (b.extrasRuns ?? 0), 0);
              const overWkts = balls.filter((b) => b.wicket).length;
              return (
                <div key={overNum} className="overflow-hidden rounded-xl border border-line">
                  <div className="flex items-center justify-between bg-[#f4f6f5] px-3 py-2 text-xs font-extrabold">
                    <span className="text-ink">Over {overNum}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-muted">
                        {overRuns} run{overRuns === 1 ? '' : 's'}{overWkts > 0 ? ` | ${overWkts} wkt${overWkts === 1 ? '' : 's'}` : ''}
                      </span>
                      <div className="hidden items-center gap-1 sm:flex">
                        {balls.map((b) => {
                          const chip = ballChip(b);
                          return (
                            <span key={b.seq} className={`grid size-5 place-items-center rounded-full text-[10px] font-extrabold ${chip.cls}`}>
                              {chip.label}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <ul className="divide-y divide-[#eef2ef] bg-white">
                    {[...balls].reverse().map((b) => {
                      const chip = ballChip(b);
                      return (
                        <li key={b.seq} className="flex items-start gap-2.5 px-3 py-2 text-xs">
                          <span className="w-8 shrink-0 pt-0.5 font-extrabold tabular-nums text-muted">
                            {b.over - 1}.{b.ballInOver}
                          </span>
                          <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-extrabold ${chip.cls}`}>
                            {chip.label}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-ink">
                              {b.bowlerName} to {b.batterName}
                              {b.bowlerStyle ? <span className="font-medium text-muted"> ({b.bowlerStyle})</span> : null}
                            </p>
                            {b.commentary && <p className="mt-0.5 text-muted">{b.commentary}</p>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
