import { useState } from 'react';
import type { Derived } from '@/lib/match';
import { SlideTabs } from '@/ui/slide-tabs';
import { EmptyState } from '@/ui/empty';
import { InningsTable } from './components/InningsTable';

export function Scorecard({ derived }: { derived: Derived }) {
  const [picked, setPicked] = useState<{ cycle: number; innings: number } | null>(null);
  const { cards, names, state } = derived;
  const innings = picked?.cycle === state.cycle ? picked.innings : cards.at(-1)?.innings;
  const card = cards.find((c) => c.innings === innings) ?? cards.at(-1);
  const otherTeam = card?.battingTeam === 'A' ? 'B' : 'A';

  return (
    <section className="rounded-lg border border-line bg-white p-3" aria-labelledby="card-title">
      <h2 id="card-title" className="mb-3 text-base font-extrabold text-gray-900">Scorecard</h2>

      {!card && (
        <EmptyState
          compact
          title="No scorecard yet"
          description="The scorecard fills in from the first ball of the innings."
        />
      )}

      {card && (
        <>
          {cards.length > 1 && (
            <div className="mb-3">
              <SlideTabs
                ariaLabel="Innings"
                value={String(card.innings)}
                onChange={(id) => setPicked({ cycle: state.cycle, innings: Number(id) })}
                tabs={cards.map((c) => ({ id: String(c.innings), label: names[c.battingTeam] }))}
              />
            </div>
          )}
          <InningsTable
            card={card}
            team={names[card.battingTeam]}
            opponent={names[otherTeam as 'A' | 'B']}
            squad={(state.squads[card.battingTeam] ?? []).map((p) => p.name)}
            fielders={(state.squads[otherTeam as 'A' | 'B'] ?? []).map((p) => p.name)}
            didNotBat={(state.squads[card.battingTeam] ?? [])
              .filter((p) => !card.batting.some((b) => b.playerId === p.id))
              .map((p) => p.name)}
          />
        </>
      )}
    </section>
  );
}
