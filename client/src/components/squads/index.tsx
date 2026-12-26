import { type ComponentType } from 'react';
import { ChevronRight, CircleDot, Hand, Star, Users } from 'lucide-react';
import type { MatchView } from '@/lib/match';
import { teamColor } from '@/lib/stats';
import { TeamBadge } from '@/ui/team-badge';
import { BatIcon, PlayerAvatar } from '@/utilities/PlayerAvatar';
import { benchOf, staffOf } from './data/bench';
import { usePlayerProfile } from '@/ui/player-profile';

type Group = 'Batter' | 'Wicketkeeper' | 'All-Rounder' | 'Bowler';

const GROUP_ORDER: Group[] = ['Batter', 'Wicketkeeper', 'All-Rounder', 'Bowler'];

type GroupIcon = ComponentType<{ className?: string }>;

const GROUP_META: Record<Group, { title: string; Icon: GroupIcon }> = {
  Batter: { title: 'Batters', Icon: BatIcon },
  Wicketkeeper: { title: 'Wicketkeepers', Icon: Hand },
  'All-Rounder': { title: 'All-Rounders', Icon: Star },
  Bowler: { title: 'Bowlers', Icon: CircleDot },
};

type RoleDef = { group: Group; label: string };

const TEAM_ROLES: Record<string, RoleDef[]> = {
  'Royal Challengers Bengaluru': [
    { group: 'Batter', label: 'Opening Batter' },
    { group: 'Batter', label: 'Top-order Batter' },
    { group: 'Batter', label: 'Middle-order Batter' },
    { group: 'Batter', label: 'Finisher' },
    { group: 'Wicketkeeper', label: 'Wicketkeeper Batter' },
    { group: 'All-Rounder', label: 'Batting All-Rounder' },
    { group: 'All-Rounder', label: 'Bowling All-Rounder' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Leg Spinner' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Death Bowler' },
  ],
  'Sunrisers Hyderabad': [
    { group: 'Batter', label: 'Opening Batter' },
    { group: 'Batter', label: 'Top-order Batter' },
    { group: 'Wicketkeeper', label: 'Wicketkeeper Batter' },
    { group: 'All-Rounder', label: 'Batting All-Rounder' },
    { group: 'All-Rounder', label: 'Batting All-Rounder' },
    { group: 'All-Rounder', label: 'Bowling All-Rounder' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Off Spinner' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Death Bowler' },
    { group: 'Bowler', label: 'Swing Bowler' },
  ],
  'Mumbai Indians': [
    { group: 'Batter', label: 'Opening Batter' },
    { group: 'Batter', label: 'Top-order Batter' },
    { group: 'Batter', label: 'Middle-order Batter' },
    { group: 'Batter', label: 'Finisher' },
    { group: 'Wicketkeeper', label: 'Wicketkeeper Batter' },
    { group: 'All-Rounder', label: 'Batting All-Rounder' },
    { group: 'All-Rounder', label: 'Bowling All-Rounder' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Leg Spinner' },
    { group: 'Bowler', label: 'Death Bowler' },
  ],
  'Chennai Super Kings': [
    { group: 'Batter', label: 'Opening Batter' },
    { group: 'Batter', label: 'Top-order Batter' },
    { group: 'Batter', label: 'Middle-order Batter' },
    { group: 'Wicketkeeper', label: 'Wicketkeeper Batter' },
    { group: 'All-Rounder', label: 'Batting All-Rounder' },
    { group: 'All-Rounder', label: 'Spin All-Rounder' },
    { group: 'All-Rounder', label: 'Bowling All-Rounder' },
    { group: 'All-Rounder', label: 'Spin All-Rounder' },
    { group: 'Bowler', label: 'Swing Bowler' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Death Bowler' },
  ],
  'Kolkata Knight Riders': [
    { group: 'Batter', label: 'Opening Batter' },
    { group: 'Batter', label: 'Top-order Batter' },
    { group: 'Batter', label: 'Middle-order Batter' },
    { group: 'Batter', label: 'Power Hitter' },
    { group: 'Wicketkeeper', label: 'Wicketkeeper Batter' },
    { group: 'All-Rounder', label: 'Spin All-Rounder' },
    { group: 'All-Rounder', label: 'Batting All-Rounder' },
    { group: 'Bowler', label: 'Mystery Spinner' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Leg Spinner' },
    { group: 'Bowler', label: 'Fast Bowler' },
  ],
  'Rajasthan Royals': [
    { group: 'Batter', label: 'Opening Batter' },
    { group: 'Batter', label: 'Top-order Batter' },
    { group: 'Batter', label: 'Middle-order Batter' },
    { group: 'Wicketkeeper', label: 'Wicketkeeper Batter' },
    { group: 'All-Rounder', label: 'Batting All-Rounder' },
    { group: 'Bowler', label: 'Swing Bowler' },
    { group: 'Bowler', label: 'Off Spinner' },
    { group: 'Bowler', label: 'Leg Spinner' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Death Bowler' },
  ],
  'Gujarat Titans': [
    { group: 'Batter', label: 'Opening Batter' },
    { group: 'Batter', label: 'Top-order Batter' },
    { group: 'Batter', label: 'Middle-order Batter' },
    { group: 'Wicketkeeper', label: 'Wicketkeeper Batter' },
    { group: 'All-Rounder', label: 'Batting All-Rounder' },
    { group: 'All-Rounder', label: 'Bowling All-Rounder' },
    { group: 'All-Rounder', label: 'Spin All-Rounder' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Leg Spinner' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Death Bowler' },
  ],
  'Punjab Kings': [
    { group: 'Batter', label: 'Opening Batter' },
    { group: 'Batter', label: 'Top-order Batter' },
    { group: 'Batter', label: 'Middle-order Batter' },
    { group: 'Wicketkeeper', label: 'Wicketkeeper Batter' },
    { group: 'All-Rounder', label: 'Power All-Rounder' },
    { group: 'All-Rounder', label: 'Bowling All-Rounder' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Left-arm Pace' },
    { group: 'Bowler', label: 'Leg Spinner' },
    { group: 'Bowler', label: 'Fast Bowler' },
    { group: 'Bowler', label: 'Death Bowler' },
  ],
};

/** Varied realistic T20 squad compositions per franchise. */
function roleOf(teamName: string, index: number): RoleDef {
  const plan = TEAM_ROLES[teamName.trim()];
  if (plan?.[index]) return plan[index];
  if (index === 0) return { group: 'Batter', label: 'Opening Batter' };
  if (index === 1) return { group: 'Batter', label: 'Top-order Batter' };
  if (index === 2) return { group: 'Batter', label: 'Middle-order Batter' };
  if (index === 3) return { group: 'Wicketkeeper', label: 'Wicketkeeper Batter' };
  if (index < 6) return { group: 'All-Rounder', label: 'Batting All-Rounder' };
  return { group: 'Bowler', label: 'Bowler' };
}

export function Squads({ view }: { view: MatchView }) {
  const { detail } = view;
  const teams = [detail.teamA, detail.teamB];
  const openProfile = usePlayerProfile();

  return (
    <section className="flex flex-col gap-3" aria-labelledby="squads-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="squads-title" className="flex items-center gap-2 text-[1.05rem] font-extrabold text-ink">
          <Users size={20} className="text-ink" aria-hidden="true" />
          Playing XI Squads
        </h2>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {teams.map((teamName) => {
          const players = detail.squads[teamName] ?? [];
          const color = teamColor(teamName);
          const rows = players.map((p, i) => ({ ...p, ...roleOf(teamName, i), order: i }));
          const bench = benchOf(teamName);
          const staff = staffOf(teamName);
          const groups = GROUP_ORDER.map((group) => ({
            group,
            rows: rows.filter((r) => r.group === group),
          })).filter((g) => g.rows.length > 0);
          const battersCount = rows.filter((r) => r.group === 'Batter' || r.group === 'Wicketkeeper').length;
          const bowlersCount = rows.filter((r) => r.group === 'Bowler' || r.group === 'All-Rounder').length;
          const stats = [
            { label: 'Players', value: rows.length },
            { label: 'Batters', value: battersCount },
            { label: 'Bowlers / AR', value: bowlersCount },
          ];

          return (
            <div key={teamName} className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
              <div
                className="flex items-center gap-2.5 px-3 py-3 text-white"
                style={{ backgroundImage: `linear-gradient(105deg, ${color}, ${color}cc)` }}
              >
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-full p-1 shadow-sm ring-2 ring-white/80"
                  style={{ backgroundColor: '#f4f4f5' }}
                >
                  <TeamBadge name={teamName} size="md" />
                </span>
                <h3 className="min-w-0 flex-1 truncate text-[1rem] font-extrabold">{teamName}</h3>
              </div>

              <dl className="grid grid-cols-3 divide-x divide-line border-b border-line py-2.5">
                {stats.map((s) => (
                  <div key={s.label} className="flex flex-col items-center gap-0.5">
                    <dd className="text-[1.2rem] font-black leading-none tabular-nums" style={{ color }}>
                      {s.value}
                    </dd>
                    <dt className="text-[0.72rem] font-medium text-muted">{s.label}</dt>
                  </div>
                ))}
              </dl>

              <div className="flex flex-col">
                {groups.map(({ group, rows: groupRows }) => {
                  const { title, Icon } = GROUP_META[group];
                  const shown = groupRows;
                  return (
                    <div key={group} className="border-b border-line last:border-b-0">
                      <p
                        className="flex items-center gap-1.5 px-3 py-1.5 text-[0.8rem] font-bold text-ink"
                        style={{ backgroundColor: `color-mix(in srgb, ${color} 10%, var(--card))` }}
                      >
                        <Icon className="size-3.5" aria-hidden="true" />
                        {title}
                        <span className="font-semibold text-muted">({groupRows.length})</span>
                      </p>
                      <ul>
                        {shown.map((p) => (
                          <li key={p.id} className="border-t border-[#f2f4f2]">
                            <button
                              type="button"
                              className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[#f7f9f8]"
                              aria-label={`${p.name} profile`}
                              onClick={() => openProfile({ name: p.name, role: p.label, team: teamName })}
                            >
                              <PlayerAvatar name={p.name} size="md" />
                              <div className="flex min-w-0 flex-1 flex-col">
                                <strong className="truncate text-[0.88rem] font-bold text-[#1d4ed8]">
                                  {p.name}
                                  {p.order === 1 ? ' (c)' : p.order === 3 ? ' (wk)' : ''}
                                </strong>
                                <span className="text-[0.72rem] text-muted">{p.label}</span>
                              </div>
                              <ChevronRight size={16} className="shrink-0 text-[#a8b0ab]" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                {rows.length === 0 && (
                  <p className="px-3 py-4 text-[0.85rem] text-muted">No players in this squad yet.</p>
                )}

                <div className="border-t border-line">
                  <p
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[0.8rem] font-bold text-ink"
                    style={{ backgroundColor: `color-mix(in srgb, ${color} 10%, var(--card))` }}
                  >
                    <Users className="size-3.5" aria-hidden="true" />
                    Bench
                    <span className="font-semibold text-muted">({bench.length})</span>
                  </p>
                  <ul>
                    {bench.map((p) => (
                      <li key={p.name} className="border-t border-[#f2f4f2]">
                        <button
                          type="button"
                          className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[#f7f9f8]"
                          aria-label={`${p.name} profile`}
                          onClick={() => openProfile({ name: p.name, role: p.role, team: teamName })}
                        >
                          <PlayerAvatar name={p.name} size="md" />
                          <div className="flex min-w-0 flex-1 flex-col">
                            <strong className="truncate text-[0.88rem] font-bold text-[#1d4ed8]">{p.name}</strong>
                            <span className="text-[0.72rem] text-muted">{p.role}</span>
                          </div>
                          <ChevronRight size={16} className="shrink-0 text-[#a8b0ab]" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-line">
                  <p
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[0.8rem] font-bold text-ink"
                    style={{ backgroundColor: `color-mix(in srgb, ${color} 10%, var(--card))` }}
                  >
                    <Star className="size-3.5" aria-hidden="true" />
                    Support Staff
                    <span className="font-semibold text-muted">({staff.length})</span>
                  </p>
                  <ul>
                    {staff.map((s) => (
                      <li
                        key={s.name}
                        className="flex items-center gap-2.5 border-t border-[#f2f4f2] px-3 py-2"
                      >
                        <PlayerAvatar name={s.name} size="md" />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <strong className="truncate text-[0.88rem] font-bold text-[#1d4ed8]">{s.name}</strong>
                          <span className="text-[0.72rem] text-muted">{s.role}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

            </div>
          );
        })}
      </div>

    </section>
  );
}
