import { MapPin, Users } from 'lucide-react';
import type { MatchView } from '@/lib/match';
import { MATCH_INFO, VENUE_INFO, type InfoRow } from './data/info';

const card = 'rounded-[10px] border border-line bg-white shadow-card';
const head = 'flex items-center gap-2 border-b border-line px-4 py-3 text-[1rem] font-extrabold text-ink';
const label = 'text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-muted';

function Details({ rows }: { rows: InfoRow[] }) {
  return (
    <dl>
      {rows.map((r) => (
        <div
          key={r.label}
          className="grid grid-cols-[110px_1fr] gap-3 border-b border-[#f2f4f2] px-4 py-2 last:border-b-0 sm:grid-cols-[140px_1fr]"
        >
          <dt className="text-[0.8rem] font-semibold text-muted">{r.label}</dt>
          <dd className="m-0 text-[0.86rem] font-semibold text-ink">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function MatchInfo({ view }: { view: MatchView }) {
  const { detail } = view;
  const teams = [detail.teamA, detail.teamB];
  const rows: InfoRow[] = [
    { label: 'Match', value: `${detail.teamA} vs ${detail.teamB} • Live T20 • Match #${detail.cycle}` },
    ...MATCH_INFO,
  ];

  return (
    <section className="flex flex-col gap-3" aria-labelledby="info-title">
      <h2 id="info-title" className="sr-only">
        Match info
      </h2>

      <div className={card}>
        <p className={head}>Info</p>
        <Details rows={rows} />
      </div>

      {teams.map((team) => {
        const players = detail.squads[team] ?? [];
        return (
          <div key={team} className={card}>
            <p className={head}>
              <Users size={18} aria-hidden="true" />
              {team}
            </p>
            <div className="px-4 py-3">
              <p className={label}>Players</p>
              <p className="mt-1 text-[0.86rem] font-semibold leading-relaxed text-ink">
                {players.length > 0 ? players.map((p) => p.name).join(', ') : 'Squad not announced yet.'}
              </p>
            </div>
          </div>
        );
      })}

      <div className={card}>
        <p className={head}>
          <MapPin size={18} aria-hidden="true" />
          Venue Guide
        </p>
        <Details rows={VENUE_INFO} />
      </div>
    </section>
  );
}
