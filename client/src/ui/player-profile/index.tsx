import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { PlayerAvatar } from '@/utilities/PlayerAvatar';

export interface PlayerCard {
  name: string;
  role: string;
  team: string;
}

const CITY = ['Bengaluru', 'Mumbai', 'Cuttack', 'Kolkata', 'Chennai', 'Delhi', 'Pune', 'Hyderabad'];
const BAT = ['Right Handed Bat', 'Left Handed Bat'];
const BOWL = ['Right-arm medium', 'Right-arm fast', 'Left-arm medium', 'Left-arm orthodox', 'Right-arm offbreak'];
const ROWS = ['Test', 'ODI', 'T20I'];
const DISCIPLINES = ['Batting', 'Bowling', 'All-Rounder'] as const;
const ROLES = ['Batter', 'Bowler', 'All-Rounder', 'Wicketkeeper'];

function hash(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % 100_003;
  return h;
}

/** A role for a name we have no squad position for. */
function roleOf(name: string): string {
  return ROLES[hash(name) % ROLES.length];
}

function profileOf(name: string) {
  const h = hash(name);
  const year = 1988 + (h % 14);
  const month = 1 + (h % 12);
  const day = 1 + ((h >> 2) % 28);
  return {
    born: new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
    place: CITY[(h >> 3) % CITY.length],
    batting: BAT[(h >> 5) % BAT.length],
    bowling: BOWL[(h >> 7) % BOWL.length],
    /* A rank of 0 means the player has no ranking in that format. */
    ranks: DISCIPLINES.map((_, d) => {
      const base = (h >> (d * 2 + 1)) % 42;
      return ROWS.map((__, f) => {
        const current = (base + f * 3 + d) % 4 === 0 ? 0 : 1 + ((base + f * 5 + d * 7) % 38);
        const best = current === 0 ? 0 : Math.max(1, current - ((h >> (f + d + 2)) % 5));
        return { format: ROWS[f], current, best };
      });
    }),
  };
}

function PlayerProfileModal({ player, onClose }: { player: PlayerCard | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<(typeof DISCIPLINES)[number]>('Batting');
  const tabBar = useRef<HTMLDivElement>(null);
  const tabButtons = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [tabMarker, setTabMarker] = useState({ left: 0, width: 0, ready: false });

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (player) {
      setTab('Batting');
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [player]);

  const p = profileOf(player?.name ?? '');
  const ranks = p.ranks[DISCIPLINES.indexOf(tab)];

  const placeTabMarker = () => {
    const button = tabButtons.current.get(tab);
    if (button) setTabMarker({ left: button.offsetLeft, width: button.offsetWidth, ready: true });
  };

  useLayoutEffect(() => {
    placeTabMarker();
  }, [tab, player]);

  useEffect(() => {
    window.addEventListener('resize', placeTabMarker);
    return () => window.removeEventListener('resize', placeTabMarker);
  }, [tab]);

  if (!player) return null;

  return (
    <dialog
      ref={dialog}
      className="player-dialog m-auto max-h-[90vh] w-[min(94vw,430px)] overflow-y-auto rounded-[12px] border-0 p-0 text-ink shadow-[0_20px_60px_rgba(0,0,0,0.3)]"
      aria-labelledby="player-name"
      onCancel={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="flex flex-col">
        <div className="flex items-start gap-3 border-b border-line px-4 py-3.5">
          <PlayerAvatar name={player.name} size="lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 id="player-name" className="truncate text-[1.1rem] font-extrabold">
              {player.name}
            </h2>
            <span className="w-fit rounded-full bg-[#eef1ef] px-2.5 py-0.5 text-[0.76rem] font-semibold text-[#3c4043]">
              {player.team}
            </span>
          </div>
          <button
            type="button"
            className="shrink-0 cursor-pointer rounded-full p-1 text-muted transition-colors hover:bg-[#eef1ef] hover:text-ink"
            onClick={onClose}
            aria-label="Close player profile"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-3 text-[0.84rem] sm:grid-cols-3">
          {[
            ['Born', p.born],
            ['Birth Place', p.place],
            ['Role', player.role],
            ['Batting Style', p.batting],
            ['Bowling Style', p.bowling],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-[0.74rem] text-muted">{k}</dt>
              <dd className="m-0 font-semibold text-ink">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="border-t border-line px-4 py-3">
          <p className="text-[0.72rem] font-extrabold uppercase tracking-[0.05em] text-[#3c4043]">Rankings</p>

          <div ref={tabBar} className="relative mt-2 flex gap-1 rounded-lg bg-[#eef1ef] p-1" role="tablist" aria-label="Ranking type">
            {tabMarker.ready && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 z-0 rounded-md bg-white shadow-sm ring-1 ring-black/5 transition-[left,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{ left: tabMarker.left, width: tabMarker.width }}
              />
            )}
            {DISCIPLINES.map((d) => (
              <button
                key={d}
                ref={(el) => {
                  if (el) tabButtons.current.set(d, el);
                  else tabButtons.current.delete(d);
                }}
                type="button"
                role="tab"
                aria-selected={tab === d}
                onClick={() => setTab(d)}
                className={`relative z-10 flex-1 cursor-pointer select-none rounded-md px-2 py-1.5 text-[0.76rem] font-semibold transition-colors duration-200 ${
                  tab === d
                    ? tabMarker.ready
                      ? 'bg-transparent font-extrabold text-brand-dark'
                      : 'bg-white font-extrabold text-brand-dark shadow-sm ring-1 ring-black/5'
                    : 'bg-transparent text-muted hover:text-ink'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <table className="mt-2 w-full border-collapse text-[0.84rem]">
            <thead>
              <tr>
                <th scope="col" className="border-b border-line py-2 text-left text-[0.78rem] font-bold text-muted">
                  Format
                </th>
                <th scope="col" className="border-b border-line py-2 text-center text-[0.78rem] font-bold text-muted">
                  Current Rank
                </th>
                <th scope="col" className="border-b border-line py-2 text-center text-[0.78rem] font-bold text-muted">
                  Best Rank
                </th>
              </tr>
            </thead>
            <tbody>
              {ranks.map((r) => (
                <tr key={r.format}>
                  <th scope="row" className="border-b border-[#f2f4f2] py-2 text-left font-semibold text-ink">
                    {r.format}
                  </th>
                  <td className="border-b border-[#f2f4f2] py-2 text-center tabular-nums">{r.current || '--'}</td>
                  <td className="border-b border-[#f2f4f2] py-2 text-center font-semibold tabular-nums">
                    {r.best || '--'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </dialog>
  );
}

const ProfileContext = createContext<(card: PlayerCard) => void>(() => {});

/** Holds the one player window, so any name on the page can open it. */
export function PlayerProfileProvider({ children }: { children: ReactNode }) {
  const [picked, setPicked] = useState<PlayerCard | null>(null);
  return (
    <ProfileContext.Provider value={setPicked}>
      {children}
      <PlayerProfileModal player={picked} onClose={() => setPicked(null)} />
    </ProfileContext.Provider>
  );
}

export const usePlayerProfile = () => useContext(ProfileContext);

/** Blue player name that opens the player window. */
export function PlayerName({
  name,
  team,
  role,
  tone = 'brand',
  className = '',
}: {
  name: string;
  team: string;
  role?: string;
  tone?: 'brand' | 'ink';
  className?: string;
}) {
  const open = usePlayerProfile();
  return (
    <button
      type="button"
      className={`cursor-pointer text-left font-semibold ${tone === 'brand' ? 'text-[#1d4ed8]' : 'text-ink'} ${className}`}
      onClick={() => open({ name, team, role: role ?? roleOf(name) })}
    >
      {name}
    </button>
  );
}
