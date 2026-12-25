import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Filter } from 'lucide-react';
import { byOver, type Derived, type MatchView } from '@/lib/match';
import { teamShort } from '@/lib/stats';
import { SlideTabs } from '@/ui/slide-tabs';
import { EmptyState } from '@/ui/empty';
import WarmTooltip from '@/ui/warm-tooltip';
import { BallMark } from '@/utilities/BallMark';

export function Overs({ view, derived }: { view: MatchView; derived: Derived }) {
  const groups = useMemo(() => byOver(view.balls), [view.balls]);
  const [picked, setPicked] = useState<number | null>(null);
  const [bowlerFilter, setBowlerFilter] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const teamOf = (i: number) => {
    const c = derived.cards.find((x) => x.innings === i);
    if (c) return derived.names[c.battingTeam];
    return derived.names[derived.cards[0]?.battingTeam === 'A' ? 'B' : 'A'];
  };
  const teams = ([1, 2] as const).map((i) => ({ i, team: teamOf(i) }));

  const innings = picked ?? derived.cards.at(-1)?.innings ?? 1;
  const team = teamOf(innings);
  const shown = groups.filter((g) => g.innings === innings);

  const bowlers = useMemo(() => {
    const seen = new Set<string>();
    for (const o of shown) {
      if (o.bowler) seen.add(o.bowler);
    }
    return [...seen];
  }, [shown]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <section className="rounded-lg border border-line bg-white p-3" aria-labelledby="overs-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <h2 id="overs-title" className="text-base font-extrabold text-gray-900">Over-by-Over Summary</h2>
        <span className="text-[0.8rem] font-semibold text-muted">{team}</span>
      </div>

      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <SlideTabs
            ariaLabel="Innings"
            value={String(innings)}
            onChange={(id) => {
              setPicked(Number(id));
              setBowlerFilter(null);
              setMenuOpen(false);
            }}
            tabs={teams.map(({ i, team: name }) => ({
              id: String(i),
              label: `${teamShort(name)} (${i === 1 ? '1st Inn' : '2nd Inn'})`,
            }))}
          />
        </div>

        {bowlers.length > 0 && (
          <div className="relative shrink-0" ref={menuRef}>
            <WarmTooltip
              content={bowlerFilter ? `Filtered by ${bowlerFilter}` : 'Filter by bowler'}
              side="top"
              size="sm"
              arrow
            >
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={bowlerFilter ? `Filter by bowler: ${bowlerFilter}` : 'Filter by bowler'}
                className={`relative inline-flex size-9 items-center justify-center rounded-lg transition-colors ${
                  bowlerFilter
                    ? 'bg-brand-soft text-brand-dark'
                    : 'bg-transparent text-ink hover:bg-[#f4f6f5] hover:text-brand-dark'
                }`}
              >
                <Filter size={18} aria-hidden="true" />
              </button>
            </WarmTooltip>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Choose bowler"
                className="absolute right-0 top-full z-40 mt-1.5 w-52 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-[0_14px_34px_rgba(16,24,40,0.16)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setBowlerFilter(null);
                    setMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[0.82rem] font-semibold transition-colors ${
                    bowlerFilter === null ? 'bg-brand-soft text-brand-dark' : 'text-ink hover:bg-[#f4f6f5]'
                  }`}
                >
                  <span>All bowlers</span>
                  {bowlerFilter === null && <Check size={14} aria-hidden="true" />}
                </button>
                <div className="my-1 border-t border-line" />
                {bowlers.map((bowler) => {
                  const active = bowlerFilter === bowler;
                  return (
                    <button
                      key={bowler}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setBowlerFilter(active ? null : bowler);
                        setMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[0.82rem] font-semibold transition-colors ${
                        active ? 'bg-brand-soft text-brand-dark' : 'text-ink hover:bg-[#f4f6f5]'
                      }`}
                    >
                      <span className="truncate">{bowler}</span>
                      {active && <Check size={14} className="shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState
          compact
          title="No overs yet"
          description={`${team} has not batted in this innings. The overs show here ball by ball.`}
        />
      ) : (
        <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
          {shown.map((o) => {
            const dimmed = bowlerFilter !== null && o.bowler !== bowlerFilter;
            const highlighted = bowlerFilter !== null && o.bowler === bowlerFilter;
            return (
              <article
                key={o.key}
                className={`rounded-lg border p-2.5 transition-opacity duration-200 ${
                  dimmed
                    ? 'border-line bg-[#fcfdfd] opacity-50'
                    : highlighted
                      ? 'border-brand bg-brand-soft/30 opacity-100'
                      : 'border-line bg-[#fcfdfd] opacity-100'
                }`}
              >
                <header className="mb-1 flex flex-wrap items-baseline gap-x-1.5 text-[0.78rem] font-semibold text-ink">
                  <span className="text-[0.88rem] font-extrabold text-brand-dark">
                    Over: {o.over}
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
            );
          })}
        </div>
      )}
    </section>
  );
}
