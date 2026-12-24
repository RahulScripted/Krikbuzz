import { useMemo, useState } from 'react';
import { byOver, type Derived, type MatchView } from '@/lib/match';
import { SlideTabs } from '@/ui/slide-tabs';
import { EmptyState } from '@/ui/empty';
import { BallMark } from '@/utilities/BallMark';

export function Overs({ view, derived }: { view: MatchView; derived: Derived }) {
  const groups = useMemo(() => byOver(view.balls), [view.balls]);
  const [picked, setPicked] = useState<number | null>(null);

  const teamOf = (i: number) => {
    const c = derived.cards.find((x) => x.innings === i);
    if (c) return derived.names[c.battingTeam];
    return derived.names[derived.cards[0]?.battingTeam === 'A' ? 'B' : 'A'];
  };
  const teams = ([1, 2] as const).map((i) => ({ i, team: teamOf(i) }));

  const innings = picked ?? derived.cards.at(-1)?.innings ?? 1;
  const team = teamOf(innings);
  const shown = groups.filter((g) => g.innings === innings);

  return (
    <section className="rounded-lg border border-line bg-white p-3" aria-labelledby="overs-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <h2 id="overs-title" className="text-base font-extrabold text-gray-900">Over-by-Over Summary</h2>
        <span className="text-[0.8rem] font-semibold text-muted">{team}</span>
      </div>

      <div className="mb-3">
        <SlideTabs
          ariaLabel="Innings"
          value={String(innings)}
          onChange={(id) => setPicked(Number(id))}
          tabs={teams.map(({ i, team: name }) => ({
            id: String(i),
            label: `${name} (${i === 1 ? '1st Inn' : '2nd Inn'})`,
          }))}
        />
      </div>

      {shown.length === 0 ? (
        <EmptyState
          compact
          title="No overs yet"
          description={`${team} has not batted in this innings. The overs show here ball by ball.`}
        />
      ) : (
        <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
          {shown.map((o) => (
            <article className="rounded-lg border border-line bg-[#fcfdfd] p-2.5" key={o.key}>
              <header className="mb-1 flex flex-wrap items-baseline gap-x-1.5 text-[0.78rem] font-semibold text-ink">
                <span className="text-[0.88rem] font-extrabold text-brand-dark">
                  {o.over} Over{o.over === 1 ? '' : 's'}
                </span>
                <span className="text-[#c9d1cc]">|</span>
                <span>{o.runs} Run{o.runs === 1 ? '' : 's'}</span>
                <span className="text-[#c9d1cc]">|</span>
                <span>{o.wickets} Wicket{o.wickets === 1 ? '' : 's'}</span>
              </header>
              <p className="mb-2 text-[0.76rem] text-muted">{o.bowler}</p>
              <ol className="flex flex-wrap gap-1.5">
                {[...o.balls].reverse().map((b) => (
                  <li key={b.seq}>
                    <BallMark ball={b} />
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
