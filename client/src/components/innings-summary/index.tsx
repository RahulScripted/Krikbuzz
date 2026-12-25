import { useInningsSummaries } from '@/hooks/useQueries';
import type { Derived } from '@/lib/match';
import { SummarySkeleton } from '@/ui/skeletons';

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

  const summaries = query.data?.summaries ?? [];
  const allBatters = derived.cards.flatMap((c) => c.batting);
  const allBowlers = derived.cards.flatMap((c) => c.bowling);
  const topBatter = allBatters.length ? [...allBatters].sort((a, b) => b.runs - a.runs)[0] : null;
  const topBowler = allBowlers.length ? [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0] : null;

  if (!summaries.length && !derived.state.done) return null;

  return (
    <section className="mt-3 flex flex-col gap-3" aria-label="AI innings summaries">
      {summaries.map((item) => (
        <article key={`${query.data?.cycle ?? derived.state.cycle}-${item.innings}`} className="rounded-lg border border-line bg-white p-3.5 shadow-card">
          <h2 className="text-sm font-extrabold text-ink">Innings {item.innings} summary</h2>
          <p className="mt-1 text-sm text-muted">{item.summary}</p>
          <ul className="mt-2 grid gap-1.5 text-sm text-ink sm:grid-cols-3">
            {item.highlights.map((highlight, index) => (
              <li key={index} className="rounded-md bg-[#f7f9f8] px-2.5 py-2">{highlight}</li>
            ))}
          </ul>
        </article>
      ))}

      {derived.state.done && derived.result && (
        <article className="rounded-xl border border-brand/25 bg-gradient-to-br from-[#f0f8f5] to-white p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-ink">Match Summary</h2>
            <span className="rounded-full bg-brand px-2.5 py-0.5 text-[0.68rem] font-extrabold uppercase tracking-[0.04em] text-white">
              Final
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink">
            <strong>{derived.result}.</strong>{' '}
            {topBatter
              ? `${topBatter.name} led the way with the bat (${topBatter.runs} off ${topBatter.balls} balls). `
              : ''}
            {topBowler && topBowler.wickets > 0
              ? `With the ball, ${topBowler.name} stood out with ${topBowler.wickets}/${topBowler.runs} in ${topBowler.overs} overs. `
              : ''}
            Thank you for following every ball live on Krikbuzz. Stay tuned for the next fixture — until next time, goodbye and stay safe.
          </p>
        </article>
      )}
    </section>
  );
}
