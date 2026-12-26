import { useInningsSummaries } from '@/hooks/useQueries';
import type { Derived } from '@/lib/match';
import { SummarySkeleton } from '@/ui/skeletons';
import { PlayerAvatar } from '@/utilities/PlayerAvatar';

function batterComment(runs: number, balls: number, sr: string): string {
  const rate = Number(sr);
  if (runs >= 50 && rate >= 150) return `Explosive fifty (${runs} off ${balls}) that put immense pressure on the bowlers.`;
  if (runs >= 50) return `Composed half-century (${runs} off ${balls}) anchoring the innings brilliantly.`;
  if (rate >= 145) return `Quick-fire cameo (${runs} off ${balls} at ${sr} SR) giving strong momentum.`;
  return `Valuable contribution of ${runs} runs off ${balls} balls for the team.`;
}

function bowlerComment(wickets: number, runs: number, overs: string): string {
  if (wickets >= 3) return `Standout spell picking up ${wickets} wickets for ${runs} runs in ${overs} overs.`;
  if (wickets === 2) return `Crucial breakthroughs with ${wickets} wickets conceding just ${runs} runs.`;
  return `Disciplined bowling effort finishing with ${wickets}/${runs} in ${overs} overs.`;
}

export function InningsSummaries({ matchId, derived }: { matchId: string; derived: Derived }) {
  const completedInnings = derived.state.done ? 2 : derived.state.current.innings === 2 ? 1 : 0;
  const query = useInningsSummaries(matchId, derived.state.cycle, completedInnings);

  if (completedInnings === 0) return null;

  if (query.isLoading) {
    return (
      <div className="mt-3" role="status" aria-label="Loading innings summaries">
        <SummarySkeleton />
        <span className="sr-only">Loading innings summaries…</span>
      </div>
    );
  }

  // Recalculate across all innings once the 2nd innings completes, otherwise show the completed innings.
  const allBatters = derived.cards.flatMap((c) => c.batting);
  const allBowlers = derived.cards.flatMap((c) => c.bowling);
  const impact = new Map<number, { name: string; runs: number; balls: number; wickets: number; bowRuns: number }>();
  for (const b of allBatters) {
    const cur = impact.get(b.playerId) ?? { name: b.name, runs: 0, balls: 0, wickets: 0, bowRuns: 0 };
    cur.runs += b.runs;
    cur.balls += b.balls;
    impact.set(b.playerId, cur);
  }
  for (const bw of allBowlers) {
    const cur = impact.get(bw.playerId) ?? { name: bw.name, runs: 0, balls: 0, wickets: 0, bowRuns: 0 };
    cur.wickets += bw.wickets;
    cur.bowRuns += bw.runs;
    impact.set(bw.playerId, cur);
  }
  const matchMvp = completedInnings === 2
    ? [...impact.values()].sort((a, b) => (b.runs + b.wickets * 25) - (a.runs + a.wickets * 25) || b.runs - a.runs)[0] ?? null
    : null;

  const displayCards = completedInnings === 2
    ? [{ label: 'Match Summary', key: `${derived.state.cycle}-match`, topBat: null, topBowl: null, mvp: matchMvp }]
    : [
        {
          label: 'Innings 1 Summary',
          key: `${derived.state.cycle}-1`,
          topBat: derived.cards.find((c) => c.innings === 1)?.batting.length
            ? [...derived.cards.find((c) => c.innings === 1)!.batting].sort((a, b) => b.runs - a.runs)[0]
            : null,
          topBowl: derived.cards.find((c) => c.innings === 1)?.bowling.length
            ? [...derived.cards.find((c) => c.innings === 1)!.bowling].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0]
            : null,
          mvp: null,
        },
      ];

  return (
    <section className="mt-3 flex flex-col gap-3" aria-label="Innings summaries">
      {displayCards.map(({ label, key, topBat, topBowl, mvp }) => {
        if (!topBat && !topBowl && !mvp) return null;
        const sr = topBat && topBat.balls > 0 ? ((topBat.runs / topBat.balls) * 100).toFixed(1) : '0.0';
        const mvpStat = mvp
          ? mvp.wickets > 0 && mvp.runs > 0
            ? `${mvp.runs} (${mvp.balls}) & ${mvp.wickets}/${mvp.bowRuns}`
            : mvp.wickets > 0
              ? `${mvp.wickets}/${mvp.bowRuns}`
              : `${mvp.runs} (${mvp.balls})`
          : '';

        return (
          <div key={key} className="rounded-2xl border border-line bg-white p-4 shadow-card">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase tracking-[0.08em] text-brand-dark">
                {label}
              </h2>
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-brand-dark">
                {mvp ? 'Player of the Match' : 'Top Performers'}
              </span>
            </div>

            <div className={`grid grid-cols-1 gap-3 ${mvp ? '' : 'md:grid-cols-2'}`}>
              {mvp && (
                <article className="flex items-start gap-3.5 rounded-xl border border-brand/30 bg-brand-soft/25 p-3.5">
                  <PlayerAvatar name={mvp.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.68rem] font-extrabold uppercase tracking-[0.08em] text-brand-dark">
                      Player of the Match (MVP)
                    </p>
                    <p className="truncate text-base font-extrabold text-ink">{mvp.name}</p>
                    <p className="mt-0.5 text-sm font-black tabular-nums text-ink">{mvpStat}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      Highest all-round match impact across both innings.
                    </p>
                  </div>
                </article>
              )}
              {topBat && (
                <article className="flex items-start gap-3.5 rounded-xl border border-line bg-[#fbfcfb] p-3.5">
                  <PlayerAvatar name={topBat.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.68rem] font-extrabold uppercase tracking-[0.08em] text-brand-dark">
                      Top Batter
                    </p>
                    <p className="truncate text-base font-extrabold text-ink">{topBat.name}</p>
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                      <span className="text-lg font-black tabular-nums text-ink">
                        {topBat.runs} <small className="text-xs font-semibold text-muted">runs</small>
                      </span>
                      <span className="border-l border-line pl-2 text-xs text-muted tabular-nums">
                        {topBat.balls} balls | {sr} SR
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      {batterComment(topBat.runs, topBat.balls, sr)}
                    </p>
                  </div>
                </article>
              )}

              {topBowl && (
                <article className="flex items-start gap-3.5 rounded-xl border border-line bg-[#fbfcfb] p-3.5">
                  <PlayerAvatar name={topBowl.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.68rem] font-extrabold uppercase tracking-[0.08em] text-brand-dark">
                      Top Bowler
                    </p>
                    <p className="truncate text-base font-extrabold text-ink">{topBowl.name}</p>
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                      <span className="text-lg font-black tabular-nums text-ink">
                        {topBowl.wickets} <small className="text-xs font-semibold text-muted">wicket{topBowl.wickets === 1 ? '' : 's'}</small>
                      </span>
                      <span className="border-l border-line pl-2 text-xs text-muted tabular-nums">
                        {topBowl.runs} runs | {topBowl.overs} ov
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      {bowlerComment(topBowl.wickets, topBowl.runs, topBowl.overs)}
                    </p>
                  </div>
                </article>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
