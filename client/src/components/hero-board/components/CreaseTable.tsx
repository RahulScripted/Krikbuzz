import type { InningsCard } from '@/lib/scorecard';
import type { Derived } from '@/lib/match';
import { useAppSelector } from '@/store/hooks';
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

  // Keep the card in step with the over shown in the commentary:
  // a fresh innings shows the opener, an announced over shows its bowler,
  // a live over shows its bowler, and a just-finished over keeps its bowler.
  const overIntro = useAppSelector((s) => s.match.overIntro);
  const expectedOver = Math.floor(derived.state.current.legalBalls / 6) + 1;
  const introMatches = Boolean(overIntro && overIntro.cycle === derived.state.cycle &&
    overIntro.innings === derived.state.current.innings && overIntro.over === expectedOver);
  const freshInnings = derived.state.current.legalBalls === 0 && !derived.state.done;
  const legalThisOver = ballsThisOver.filter((b) => b.isLegal).length;
  const overInProgress = ballsThisOver.length > 0 && legalThisOver < 6;
  const bowlerName = freshInnings
    ? overIntro?.bowler.name ?? derived.bowler?.name ?? null
    : introMatches
      ? overIntro!.bowler.name
      : overInProgress
        ? ballsThisOver[0].bowler.name
        : ballsThisOver.at(-1)?.bowler.name ?? derived.bowler?.name ?? null;
  const bowlingLine = bowlerName
    ? currentCard?.bowling.find((line) => line.name === bowlerName) ?? null
    : null;

  const battingSquad = derived.state.squads[derived.state.current.battingTeam];
  const bowlingSquad = derived.state.squads[derived.state.current.battingTeam === 'A' ? 'B' : 'A'];
  const batterRole = (name: string) => {
    const hand = battingSquad.find((p) => p.name === name)?.battingHand;
    return hand === 'left' ? 'Left-hand batter' : 'Right-hand batter';
  };
  const bowlerStyle = bowlerName
    ? (overIntro?.bowler.name === bowlerName ? overIntro.bowler.bowlingStyle : null)
      ?? bowlingSquad.find((p) => p.name === bowlerName)?.bowlingStyle
      ?? derived.bowler?.bowlingStyle
      ?? null
    : null;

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
                <div className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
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
                  <p className="truncate text-[0.7rem] font-medium text-muted">{batterRole(name)}</p>
                </div>
                <span className={figure}>{l?.runs ?? 0}</span>
                <span className="w-8 text-right text-[0.82rem] tabular-nums text-muted">({l?.balls ?? 0})</span>
              </li>
            );
          })}
        </ul>
      </div>

      {bowlerName && (
        <div className="border-t border-line pt-2.5">
          <p className={label}>Bowling</p>
          <div className="flex items-center gap-2.5 py-1.5">
            <PlayerAvatar name={bowlerName} />
            <div className="min-w-0 flex-1">
              <PlayerName name={bowlerName} team={bowlingTeam} className="block truncate text-[0.9rem]" />
              {bowlerStyle && (
                <p className="truncate text-[0.7rem] font-medium text-muted">{bowlerStyle}</p>
              )}
            </div>
            <span className={figure}>
              {bowlingLine?.wickets ?? 0}/{bowlingLine?.runs ?? 0}
            </span>
            <span className="w-8 text-right text-[0.82rem] tabular-nums text-muted">
              ({bowlingLine?.overs ?? '0.0'})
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
