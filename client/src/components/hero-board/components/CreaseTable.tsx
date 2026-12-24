import type { InningsCard } from '@/lib/scorecard';
import type { Derived } from '@/lib/match';
import { BallMark } from '@/utilities/BallMark';
import { BatIcon, PlayerAvatar } from '@/utilities/PlayerAvatar';
import { PlayerName } from '@/ui/player-profile';

interface Props {
  derived: Derived;
  currentCard: InningsCard | undefined;
}

const label = 'text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted';
const figure = 'text-[0.88rem] font-bold tabular-nums';

export function CreaseTable({ derived, currentCard }: Props) {
  const batter = (name: string | null) =>
    currentCard?.batting.find((b) => b.name === name && !b.out);

  const battingTeam = derived.names[derived.state.current.battingTeam];
  const bowlingTeam = derived.names[derived.state.current.battingTeam === 'A' ? 'B' : 'A'];
  const ballsThisOver = derived.thisOver.balls;
  const emptySlots = Math.max(0, 6 - ballsThisOver.length);

  return (
    <div className="flex flex-col rounded-[10px] border border-line bg-white px-4 py-3.5 shadow-card">
      <div>
        <p className={label}>Batting</p>
        <ul className="mt-1.5 flex flex-col">
          {[derived.striker, derived.nonStriker].map((name, i) => {
            if (!name) return null;
            const l = batter(name);
            return (
              <li className="flex items-center gap-2.5 py-1.5" key={name}>
                <PlayerAvatar name={name} />
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  <PlayerName name={name} team={battingTeam} className="truncate text-[0.9rem]" />
                  {i === 0 && (
                    <span
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-brand-soft px-1.5 py-0.5 text-brand-dark"
                      title="On strike"
                    >
                      <BatIcon className="size-3" />
                      <span className="sr-only">(on strike)</span>
                    </span>
                  )}
                </span>
                <span className={figure}>{l?.runs ?? 0}</span>
                <span className="w-8 text-right text-[0.82rem] tabular-nums text-muted">({l?.balls ?? 0})</span>
              </li>
            );
          })}
        </ul>
      </div>

      {derived.bowler && (
        <div className="border-t border-line pt-2.5">
          <p className={label}>Bowling</p>
          <div className="flex items-center gap-2.5 py-1.5">
            <PlayerAvatar name={derived.bowler.name} />
            <PlayerName name={derived.bowler.name} team={bowlingTeam} className="min-w-0 flex-1 truncate text-[0.9rem]" />
            <span className={figure}>
              {derived.bowler.line?.wickets ?? 0}/{derived.bowler.line?.runs ?? 0}
            </span>
            <span className="w-8 text-right text-[0.82rem] tabular-nums text-muted">
              ({derived.bowler.line?.overs ?? '0.0'})
            </span>
          </div>
        </div>
      )}

      <div className="mt-auto flex items-center gap-2.5 border-t border-line pt-3">
        <span className="shrink-0 text-[0.8rem] font-semibold text-muted">Over {derived.thisOver.number}</span>
        <ol className="ml-auto flex items-center gap-1.5">
          {ballsThisOver.map((b) => (
            <li key={b.seq}>
              <BallMark ball={b} />
            </li>
          ))}
          {Array.from({ length: emptySlots }, (_, i) => (
            <li key={`empty-${i}`} aria-hidden="true">
              <span className="block size-7 rounded-full border border-dashed border-line-strong" />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
