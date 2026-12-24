import { useInningsSummaries } from '@/hooks/useQueries';

export function InningsSummaries({ matchId }: { matchId: string }) {
  const query = useInningsSummaries(matchId);
  if (!query.data?.summaries.length) return null;

  return (
    <section className="mt-3 flex flex-col gap-3" aria-label="AI innings summaries">
      {query.data.summaries.map((item) => (
        <article key={`${query.data.cycle}-${item.innings}`} className="rounded-lg border border-line bg-white p-3 shadow-card">
          <h2 className="text-sm font-extrabold text-ink">Innings {item.innings} summary</h2>
          <p className="mt-1 text-sm text-muted">{item.summary}</p>
          <ul className="mt-2 grid gap-1 text-sm text-ink sm:grid-cols-3">
            {item.highlights.map((highlight, index) => <li key={index} className="rounded-md bg-[#f7f9f8] px-2.5 py-2">{highlight}</li>)}
          </ul>
        </article>
      ))}
    </section>
  );
}
