import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import { LeaderboardPodium, type LeaderboardRanking } from '@/components/ui/leaderboard-podium';
import { api } from '@/lib/api';
import { teamShort } from '@/lib/stats';
import { TeamBadge } from '@/ui/team-badge';
import { PlayerAvatar } from '@/utilities/PlayerAvatar';

function formatNrr(value: number): string {
  return value >= 0 ? `+${value.toFixed(3)}` : value.toFixed(3);
}

/**
 * Only renders once at least 1 tournament season has completed.
 * Includes a season selector dropdown to inspect any past tournament's podium, MVP & final standings.
 */
export function PastTournamentsSection() {
  const { data } = useQuery({
    queryKey: ['past-tournaments'],
    queryFn: () => api.pastTournaments(),
    staleTime: 60_000,
  });

  const seasons = data?.tournaments ?? [];
  const [selectedId, setSelectedId] = useState<number | null>(null);

  if (seasons.length === 0) return null;

  const season = seasons.find((s) => s.id === selectedId) ?? seasons[0];

  const rankings: LeaderboardRanking[] = [
    {
      userId: `s${season.seasonNumber}-1`,
      userName: teamShort(season.champion),
      rank: 1,
      value: 1,
      valueLabel: 'Champion',
      avatar: <TeamBadge name={season.champion} size="sm" />,
    },
    {
      userId: `s${season.seasonNumber}-2`,
      userName: teamShort(season.runnerUp),
      rank: 2,
      value: 2,
      valueLabel: 'Runner-up',
      avatar: <TeamBadge name={season.runnerUp} size="sm" />,
    },
    ...(season.thirdPlace
      ? [
          {
            userId: `s${season.seasonNumber}-3`,
            userName: teamShort(season.thirdPlace),
            rank: 3,
            value: 3,
            valueLabel: '3rd Place',
            avatar: <TeamBadge name={season.thirdPlace} size="sm" />,
          },
        ]
      : []),
  ];

  const renderGroup = (
    title: string,
    rows: Array<{ team: { name: string; short: string }; played: number; won: number; lost: number; points: number; nrr: number }>,
  ) => (
    <div className="overflow-x-auto rounded-xl border border-line bg-white p-3">
      <p className="mb-2 text-[0.7rem] font-extrabold uppercase tracking-[0.06em] text-brand-dark">{title}</p>
      <table className="w-full min-w-[260px] text-left text-xs">
        <thead>
          <tr className="border-b border-line text-[10px] font-bold uppercase text-muted">
            <th className="py-1">Team</th>
            <th className="py-1 text-right">P</th>
            <th className="py-1 text-right">W</th>
            <th className="py-1 text-right">L</th>
            <th className="py-1 text-right">Pts</th>
            <th className="py-1 text-right">NRR</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {rows.map((r) => (
            <tr key={r.team.short}>
              <td className="flex items-center gap-1.5 py-1.5 font-bold text-ink">
                <TeamBadge name={r.team.name} size="xs" />
                <span>{r.team.short}</span>
              </td>
              <td className="py-1.5 text-right tabular-nums text-muted">{r.played}</td>
              <td className="py-1.5 text-right tabular-nums text-muted">{r.won}</td>
              <td className="py-1.5 text-right tabular-nums text-muted">{r.lost}</td>
              <td className="py-1.5 text-right font-extrabold tabular-nums text-brand-dark">{r.points}</td>
              <td className="py-1.5 text-right tabular-nums text-muted">{formatNrr(r.nrr)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy size={16} className="text-amber-500" aria-hidden="true" />
          <h3 className="text-sm font-extrabold text-ink sm:text-base">
            Past Tournaments ({seasons.length})
          </h3>
        </div>

        <label className="flex items-center gap-2 text-xs font-bold text-muted">
          <span>Select Season</span>
          <select
            value={season.id}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            aria-label="Select past tournament season"
            className="h-8 cursor-pointer rounded-lg border border-line-strong bg-white px-2.5 text-xs font-bold text-ink outline-none focus:border-brand"
          >
            {seasons.map((s) => (
              <option key={s.id} value={s.id}>
                Season {s.seasonNumber} — {teamShort(s.champion)} Champion
              </option>
            ))}
          </select>
        </label>
      </div>

      <article className="rounded-2xl border border-line bg-[#fafcfb] p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-dark">
            Season {season.seasonNumber} Final Podium
          </span>
          <span className="text-[11px] font-semibold text-muted">
            Completed {new Date(season.completedAt).toLocaleDateString()}
          </span>
        </div>

        <LeaderboardPodium rankings={rankings} />

        {season.mvpName && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-white p-3">
            <PlayerAvatar name={season.mvpName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.08em] text-amber-600">
                Final Player of the Match (MVP)
              </p>
              <p className="truncate text-sm font-extrabold text-ink">{season.mvpName}</p>
              {season.mvpStat && (
                <p className="truncate text-xs font-semibold text-muted">{season.mvpStat}</p>
              )}
            </div>
          </div>
        )}

        {(season.groupA.length > 0 || season.groupB.length > 0) && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {season.groupA.length > 0 && renderGroup('Final Group A Standings', season.groupA)}
            {season.groupB.length > 0 && renderGroup('Final Group B Standings', season.groupB)}
          </div>
        )}

        {season.fixtures.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.06em] text-brand-dark">
                Season {season.seasonNumber} Match Results ({season.fixtures.filter((f) => f.status === 'completed').length})
              </p>
              <span className="text-[0.66rem] font-medium text-muted">
                Archived season summary
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {season.fixtures
                .filter((f) => f.status === 'completed' && f.teamA && f.teamB)
                .map((m) => (
                  <div key={m.id} className="rounded-xl border border-line bg-white p-3 text-xs">
                    <p className="mb-1.5 text-[0.64rem] font-extrabold uppercase tracking-[0.06em] text-muted">
                      {m.label.replace(/\s*·\s*/g, ' | ')}
                    </p>
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        <TeamBadge name={m.teamA!} size="xs" />
                        <span className="font-bold text-ink">{teamShort(m.teamA!)}</span>
                        <span className="font-black tabular-nums text-ink">
                          {m.homeRuns ?? '—'}{m.homeWickets != null ? `/${m.homeWickets}` : ''}
                        </span>
                      </div>
                      <span className="text-[0.6rem] font-black uppercase text-muted">vs</span>
                      <div className="flex flex-col items-center gap-0.5">
                        <TeamBadge name={m.teamB!} size="xs" />
                        <span className="font-bold text-ink">{teamShort(m.teamB!)}</span>
                        <span className="font-black tabular-nums text-ink">
                          {m.awayRuns ?? '—'}{m.awayWickets != null ? `/${m.awayWickets}` : ''}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 rounded-md bg-brand-soft/60 px-2 py-1 text-center text-[0.68rem] font-bold text-brand-dark">
                      {m.resultText || (m.winner ? `${m.winner} won` : 'Completed')}
                    </p>
                    {m.mvpName && (
                      <p className="mt-1 truncate text-center text-[0.64rem] font-semibold text-muted">
                        MVP: <span className="font-bold text-ink">{m.mvpName}</span>
                        {m.mvpStat ? ` (${m.mvpStat})` : ''}
                      </p>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
