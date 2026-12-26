import { MapPin, Trophy, Users } from 'lucide-react';
import type { AssistantCard } from '@/lib/api';
import { teamShort } from '@/lib/stats';
import { PlayerAvatar } from '@/utilities/PlayerAvatar';
import { TeamBadge } from '@/ui/team-badge';

/** Compact, richly styled cards rendered inside Krikbuzz Assistant chat bubbles. */
export function AssistantCardView({ card }: { card: AssistantCard }) {
  if (card.kind === 'venue') {
    return (
      <div className="mt-2 rounded-xl border border-line bg-white p-2.5 text-left text-ink shadow-xs">
        <div className="flex items-center gap-2 border-b border-line pb-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
            <MapPin size={14} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[0.8rem] font-extrabold text-ink">{card.stadium}</p>
            <p className="truncate text-[0.68rem] text-muted">{card.city}</p>
          </div>
        </div>
        <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1.5 text-[0.68rem]">
          <div>
            <dt className="font-semibold text-muted">Series</dt>
            <dd className="font-bold text-ink">{card.series}</dd>
          </div>
          <div>
            <dt className="font-semibold text-muted">Capacity</dt>
            <dd className="font-bold text-ink">{card.capacity}</dd>
          </div>
          <div className="col-span-2">
            <dt className="font-semibold text-muted">Ends</dt>
            <dd className="font-bold text-ink">{card.ends}</dd>
          </div>
          <div>
            <dt className="font-semibold text-muted">Umpires</dt>
            <dd className="font-bold text-ink">{card.umpires}</dd>
          </div>
          <div>
            <dt className="font-semibold text-muted">Referee</dt>
            <dd className="font-bold text-ink">{card.referee}</dd>
          </div>
        </dl>
      </div>
    );
  }

  if (card.kind === 'live') {
    const scoreA = card.innings?.find((i) => i.battingTeam === card.teamA);
    const scoreB = card.innings?.find((i) => i.battingTeam === card.teamB);
    return (
      <div className="mt-2 rounded-xl border border-line bg-white p-2.5 text-left text-ink shadow-xs">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="flex flex-col items-center gap-0.5 text-center">
            <TeamBadge name={card.teamA} size="sm" />
            <span className="text-[0.68rem] font-extrabold text-ink">{teamShort(card.teamA)}</span>
            {scoreA && (
              <span className="text-[0.72rem] font-black tabular-nums text-ink">
                {scoreA.runs}/{scoreA.wickets} <span className="text-[0.62rem] font-semibold text-muted">({scoreA.overs})</span>
              </span>
            )}
          </div>
          <span className="text-[0.62rem] font-black uppercase tracking-[0.08em] text-muted">vs</span>
          <div className="flex flex-col items-center gap-0.5 text-center">
            <TeamBadge name={card.teamB} size="sm" />
            <span className="text-[0.68rem] font-extrabold text-ink">{teamShort(card.teamB)}</span>
            {scoreB && (
              <span className="text-[0.72rem] font-black tabular-nums text-ink">
                {scoreB.runs}/{scoreB.wickets} <span className="text-[0.62rem] font-semibold text-muted">({scoreB.overs})</span>
              </span>
            )}
          </div>
        </div>
        <div className="mt-2 rounded-lg bg-[#f4f8f6] px-2.5 py-1.5 text-center">
          {card.result ? (
            <p className="text-[0.74rem] font-extrabold text-brand-dark">{card.result}</p>
          ) : (
            <p className="text-[0.74rem] font-extrabold tabular-nums text-ink">
              {teamShort(card.battingTeam)} {card.runs}/{card.wickets}{' '}
              <span className="font-semibold text-muted">({card.overs} ov)</span>
              {card.target ? <span className="text-brand-dark"> | Target {card.target}</span> : null}
            </p>
          )}
          <p className="mt-0.5 text-[0.64rem] font-medium text-muted">{card.venue}</p>
        </div>
      </div>
    );
  }

  if (card.kind === 'past') {
    return (
      <div className="mt-2 flex flex-col gap-2">
        {card.items.map((m) => (
          <div key={m.id} className="rounded-xl border border-line bg-white p-2.5 text-left text-ink shadow-xs">
            <p className="mb-1.5 text-[0.62rem] font-extrabold uppercase tracking-[0.06em] text-muted">{m.label}</p>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
              <div className="flex flex-col items-center gap-0.5 text-center">
                <TeamBadge name={m.teamA} size="xs" />
                <span className="text-[0.68rem] font-extrabold text-ink">{teamShort(m.teamA)}</span>
                <span className="text-[0.72rem] font-black tabular-nums text-ink">{m.scoreA}</span>
              </div>
              <span className="text-[0.6rem] font-black uppercase tracking-[0.08em] text-muted">vs</span>
              <div className="flex flex-col items-center gap-0.5 text-center">
                <TeamBadge name={m.teamB} size="xs" />
                <span className="text-[0.68rem] font-extrabold text-ink">{teamShort(m.teamB)}</span>
                <span className="text-[0.72rem] font-black tabular-nums text-ink">{m.scoreB}</span>
              </div>
            </div>
            <p className="mt-1.5 rounded-md bg-brand-soft/60 px-2 py-1 text-center text-[0.68rem] font-bold text-brand-dark">
              {m.result}
            </p>
            {m.mvpName && (
              <div className="mt-2 flex items-center gap-2 border-t border-line pt-2">
                <PlayerAvatar name={m.mvpName} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[0.58rem] font-extrabold uppercase tracking-[0.08em] text-amber-600">MVP</p>
                  <p className="truncate text-[0.72rem] font-extrabold text-ink">{m.mvpName}</p>
                  {m.mvpStat && <p className="truncate text-[0.64rem] font-semibold text-muted">{m.mvpStat}</p>}
                </div>
                <Trophy size={13} className="shrink-0 text-amber-500" aria-hidden="true" />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (card.kind === 'poll') {
    const renderPoll = (title: string, data: { A: number; B: number; total: number; percentA: number; percentB: number }) => (
      <div className="rounded-lg bg-[#f4f8f6] p-2">
        <div className="mb-1.5 flex items-center justify-between text-[0.64rem] font-bold text-muted">
          <span className="uppercase tracking-[0.06em]">{title}</span>
          <span>{data.total} votes</span>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 text-center">
          <div className="flex flex-col items-center gap-0.5">
            <TeamBadge name={card.teamA} size="xs" />
            <span className="text-[0.68rem] font-extrabold text-ink">{teamShort(card.teamA)}</span>
            <span className="text-[0.72rem] font-black tabular-nums text-brand-dark">{data.percentA}%</span>
          </div>
          <span className="text-[0.6rem] font-black uppercase text-muted">vs</span>
          <div className="flex flex-col items-center gap-0.5">
            <TeamBadge name={card.teamB} size="xs" />
            <span className="text-[0.68rem] font-extrabold text-ink">{teamShort(card.teamB)}</span>
            <span className="text-[0.72rem] font-black tabular-nums text-brand-dark">{data.percentB}%</span>
          </div>
        </div>
        <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-gray-200">
          <div className="bg-brand" style={{ width: `${data.percentA}%` }} />
          <div className="bg-amber-400" style={{ width: `${data.percentB}%` }} />
        </div>
      </div>
    );
    return (
      <div className="mt-2 flex flex-col gap-2 rounded-xl border border-line bg-white p-2.5 text-ink shadow-xs">
        {renderPoll('Match Winner Poll', card.outcome)}
        {renderPoll('Fan Favorite Poll', card.favorite)}
      </div>
    );
  }

  if (card.kind === 'leaderboard') {
    return (
      <div className="mt-2 rounded-xl border border-line bg-white p-2.5 text-left text-ink shadow-xs">
        <div className="mb-1.5 flex items-center gap-1.5 text-[0.66rem] font-extrabold uppercase tracking-[0.06em] text-brand-dark">
          <Users size={12} aria-hidden="true" /> Top Predictors
        </div>
        <ol className="divide-y divide-line">
          {card.items.map((e) => (
            <li key={e.rank} className="flex items-center justify-between gap-2 py-1.5 text-[0.72rem]">
              <div className="flex min-w-0 items-center gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-soft text-[0.64rem] font-black text-brand-dark">
                  {e.rank}
                </span>
                <span className="truncate font-bold text-ink">{e.name}</span>
              </div>
              <span className="shrink-0 text-[0.68rem] font-extrabold tabular-nums text-brand-dark">
                {e.points} pts
              </span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (card.kind === 'standings') {
    const renderGroup = (title: string, rows: typeof card.groupA) => (
      <div>
        <p className="mb-1 text-[0.64rem] font-extrabold uppercase tracking-[0.06em] text-brand-dark">{title}</p>
        <table className="w-full text-[0.68rem]">
          <thead>
            <tr className="border-b border-line text-left text-[0.6rem] font-bold text-muted">
              <th className="py-0.5">Team</th>
              <th className="py-0.5 text-right">P</th>
              <th className="py-0.5 text-right">W</th>
              <th className="py-0.5 text-right">Pts</th>
              <th className="py-0.5 text-right">NRR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {rows.map((r) => (
              <tr key={r.short}>
                <td className="py-1 font-bold text-ink">{r.short}</td>
                <td className="py-1 text-right tabular-nums text-muted">{r.played}</td>
                <td className="py-1 text-right tabular-nums text-muted">{r.won}</td>
                <td className="py-1 text-right font-extrabold tabular-nums text-brand-dark">{r.points}</td>
                <td className="py-1 text-right tabular-nums text-muted">{`${r.nrr >= 0 ? '+' : ''}${r.nrr.toFixed(2)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    return (
      <div className="mt-2 flex flex-col gap-2.5 rounded-xl border border-line bg-white p-2.5 text-ink shadow-xs">
        {renderGroup('Group A', card.groupA)}
        {renderGroup('Group B', card.groupB)}
      </div>
    );
  }

  if (card.kind === 'topScorer') {
    return (
      <div className="mt-2 rounded-xl border border-line bg-white p-2.5 text-left text-ink shadow-xs">
        <div className="flex items-center gap-2.5">
          <PlayerAvatar name={card.name} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-[0.58rem] font-extrabold uppercase tracking-[0.08em] text-brand-dark">Top Scorer</p>
            <p className="truncate text-[0.86rem] font-extrabold text-ink">{card.name}</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <TeamBadge name={card.team} size="xs" />
              <span className="truncate text-[0.68rem] font-semibold text-muted">{card.team}</span>
            </div>
          </div>
          <Trophy size={15} className="shrink-0 text-amber-500" aria-hidden="true" />
        </div>
        <dl className="mt-2.5 grid grid-cols-4 gap-1.5 rounded-lg bg-[#f4f8f6] p-2 text-center">
          <div>
            <dt className="text-[0.58rem] font-bold uppercase text-muted">Runs</dt>
            <dd className="text-[0.88rem] font-black tabular-nums text-brand-dark">{card.runs}</dd>
          </div>
          <div>
            <dt className="text-[0.58rem] font-bold uppercase text-muted">Balls</dt>
            <dd className="text-[0.88rem] font-black tabular-nums text-ink">{card.balls}</dd>
          </div>
          <div>
            <dt className="text-[0.58rem] font-bold uppercase text-muted">4s / 6s</dt>
            <dd className="text-[0.82rem] font-black tabular-nums text-ink">{card.fours} / {card.sixes}</dd>
          </div>
          <div>
            <dt className="text-[0.58rem] font-bold uppercase text-muted">SR</dt>
            <dd className="text-[0.82rem] font-black tabular-nums text-ink">{card.strikeRate}</dd>
          </div>
        </dl>
      </div>
    );
  }

  return null;
}
