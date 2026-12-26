import { ChevronLeft, ChevronRight, Shield } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export type Team = {
  name: string;
  logo?: string;
  code?: string;
  color?: string;
};

export type MatchSide = {
  team: Team | null;
  score: number | null;
  overs?: number | null;
  penalties?: number | null;
};

export type Match = {
  id: string;
  date?: string;
  time?: string;
  status?: 'finished' | 'upcoming';
  home: MatchSide;
  away: MatchSide;
  winner?: 'home' | 'away';
  badge?: string;
};

export type Round = {
  name: string;
  matches: Match[];
};

export interface KnockoutBracketProps {
  rounds: Round[];
  initialRound?: number;
  thirdPlace?: Match;
  thirdPlaceLabel?: string;
  className?: string;
}

const CARD_W = 250;
const CARD_H = 124;
const GAP_X = 40;
const GAP_Y = 20;
const COL_W = CARD_W + GAP_X;
const ROW = CARD_H + GAP_Y;
const VISIBLE_COLS = 3;
const CONNECTOR_POCKET = 20;
const CONNECTOR_STEM = GAP_X - CONNECTOR_POCKET;
const HEADER_H = 44;
const PAD_X = 8;
const PAD_Y = 12;

const REFLOW = { type: 'spring', stiffness: 260, damping: 32, mass: 0.9 } as const;
const REFLOW_OPACITY = { duration: 0.28, ease: EASE_OUT } as const;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const colX = (r: number, page: number) => PAD_X + (r - page) * COL_W;
const isInWindow = (r: number, page: number, visibleCols: number) => r >= page && r < page + visibleCols;

type Connector = { key: string; x: number; y: number; height: number; visible: boolean };

function BracketConnector({ connector, transition }: { connector: Connector; transition: object }) {
  const { x, y, height, visible } = connector;
  const geo = visible
    ? transition
    : { ...transition, x: { duration: 0 }, y: { duration: 0 }, height: { duration: 0 } };
  return (
    <motion.div
      aria-hidden="true"
      initial={false}
      animate={{ x, y, height, opacity: visible ? 1 : 0 }}
      transition={geo}
      className="pointer-events-none absolute left-0 top-0 rounded-r-xl border-y border-r border-line-strong"
      style={{ width: CONNECTOR_POCKET, willChange: 'transform' }}
    >
      <span className="absolute left-full top-1/2 h-px bg-line-strong" style={{ width: CONNECTOR_STEM }} />
    </motion.div>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0])
    .join('')
    .toUpperCase();

function TeamCrest({ team }: { team: Team | null }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = team?.logo && team.logo !== failedSrc ? team.logo : null;

  return (
    <span className="flex h-5 w-7 shrink-0 items-center justify-center">
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setFailedSrc(src)}
          className="h-5 w-5 shrink-0 rounded-[4px] object-contain"
        />
      ) : team ? (
        <span
          className="grid size-6 place-items-center rounded-full text-[9px] font-extrabold leading-none text-white"
          style={{ background: team.color ?? '#009270' }}
        >
          {team.code ?? initials(team.name)}
        </span>
      ) : (
        <Shield className="size-5 fill-current text-muted/45" />
      )}
    </span>
  );
}

function WinnerMarker() {
  return (
    <svg viewBox="0 0 6 8" aria-hidden="true" className="h-2 w-1.5 shrink-0 fill-brand">
      <path d="M6 0 0 4 6 8Z" />
    </svg>
  );
}

function TeamRow({ side, isWinner, decided }: { side: MatchSide; isWinner: boolean; decided: boolean }) {
  const dim = decided && !isWinner;
  return (
    <div className="flex items-center gap-2.5">
      <TeamCrest team={side.team} />
      <span className={cn('min-w-0 flex-1 truncate text-[0.9rem] font-semibold text-ink', dim && 'text-muted')}>
        {side.team?.name ?? 'TBD'}
      </span>
      {side.score != null && (
        <span className={cn('shrink-0 text-[0.86rem] font-bold tabular-nums text-ink', dim && 'text-muted')}>
          {side.overs != null ? `${side.score} (${side.overs})` : side.penalties != null ? `${side.score} (${side.penalties})` : side.score}
        </span>
      )}
      <span className="flex w-1.5 shrink-0 items-center">{isWinner && <WinnerMarker />}</span>
    </div>
  );
}

function sideLabel(side: MatchSide) {
  const name = side.team?.name ?? 'TBD';
  if (side.score == null) return name;
  return side.overs != null ? `${name} ${side.score} in ${side.overs} overs` : `${name} ${side.score}`;
}

const isFinished = (m: Match) => (m.status ? m.status === 'finished' : m.winner != null);

function matchLabel(roundName: string, m: Match) {
  const finished = isFinished(m);
  const sides = finished ? `${sideLabel(m.home)}, ${sideLabel(m.away)}` : `${sideLabel(m.home)} versus ${sideLabel(m.away)}`;
  const winnerName = m.winner ? m[m.winner].team?.name : undefined;
  return `${roundName}: ${sides}${winnerName ? `, ${winnerName} won` : ''}`;
}

function MatchCard({ match }: { match: Match }) {
  const finished = isFinished(match);
  const decided = finished && match.winner != null;
  const badge = match.badge ?? (finished ? 'FINAL' : 'TBD');

  return (
    <div
      style={{ width: CARD_W, height: CARD_H }}
      className="rounded-2xl border border-line bg-white p-4 shadow-card"
    >
      <div className="mb-3 flex h-5 items-center justify-between gap-2">
        <span className="min-w-0 flex-1 truncate text-xs font-semibold leading-5 text-muted">
          {[match.date, match.time].filter(Boolean).join(', ')}
        </span>
        {badge && (
          <span
            className={cn(
              'shrink-0 rounded-full px-2.5 text-[10px] font-extrabold leading-5',
              finished
                ? 'bg-brand-soft text-brand-dark'
                : badge === 'LIVE'
                  ? 'bg-red-50 text-danger'
                  : 'bg-[#f1f3f2] text-muted',
            )}
          >
            {badge}
          </span>
        )}
      </div>
      <div className="space-y-2.5">
        <TeamRow side={match.home} decided={decided} isWinner={decided && match.winner === 'home'} />
        <TeamRow side={match.away} decided={decided} isWinner={decided && match.winner === 'away'} />
      </div>
    </div>
  );
}

export function KnockoutBracket({
  rounds,
  initialRound = 0,
  thirdPlace,
  thirdPlaceLabel = 'Third place play-off',
  className,
}: KnockoutBracketProps) {
  const reduce = useReducedMotion();
  const visibleCols = Math.min(VISIBLE_COLS, rounds.length);
  const maxPage = Math.max(0, rounds.length - Math.min(2, rounds.length));
  const [page, setPage] = useState(() => clamp(initialRound, 0, maxPage));
  const transition = reduce ? { duration: 0 } : { ...REFLOW, opacity: REFLOW_OPACITY };

  const pageStatus = useMemo(() => {
    const names = rounds.slice(page, page + visibleCols).map((round) => round.name);
    if (names.length <= 1) return `Showing ${names[0] ?? 'rounds'}`;
    if (names.length === 2) return `Showing ${names[0]} and ${names[1]}`;
    return `Showing ${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`;
  }, [rounds, page, visibleCols]);

  const { cy, containerHeight, connectors } = useMemo(() => {
    const centers: number[][] = new Array(rounds.length);
    const base = rounds[page];
    centers[page] = base.matches.map((_, i) => PAD_Y + i * ROW + CARD_H / 2);
    for (let r = page + 1; r < rounds.length; r++) {
      const feeders = centers[r - 1];
      const row: number[] = [];
      for (let k = 0; k < rounds[r].matches.length; k++) {
        const top = feeders[2 * k];
        if (top == null) {
          const prev = row[k - 1];
          row[k] = prev == null ? PAD_Y + CARD_H / 2 : prev + ROW;
        } else {
          row[k] = (top + (feeders[2 * k + 1] ?? top)) / 2;
        }
      }
      centers[r] = row;
    }
    for (let r = page - 1; r >= 0; r--) {
      const half = ROW / 2 ** (page - r + 1);
      centers[r] = rounds[r].matches.map((_, i) => {
        const parent = centers[r + 1][Math.floor(i / 2)] ?? PAD_Y;
        return parent + (i % 2 === 0 ? -half : half);
      });
    }

    const list: Connector[] = [];
    for (let r = 1; r < rounds.length; r++) {
      const feederRight = colX(r - 1, page) + CARD_W;
      const visible = isInWindow(r, page, visibleCols) && isInWindow(r - 1, page, visibleCols);
      rounds[r].matches.forEach((_, k) => {
        const yTop = centers[r - 1][2 * k] ?? centers[r][k];
        const yBot = centers[r - 1][2 * k + 1] ?? yTop;
        list.push({ key: `${r}-${k}`, x: feederRight, y: yTop, height: Math.max(0, yBot - yTop), visible });
      });
    }

    const lowest = Math.max(PAD_Y + CARD_H / 2, ...centers.slice(page, page + visibleCols).flat());
    return { cy: centers, containerHeight: lowest + CARD_H / 2 + PAD_Y, connectors: list };
  }, [rounds, page, visibleCols]);

  const containerWidth = visibleCols * CARD_W + (visibleCols - 1) * GAP_X + 2 * PAD_X;

  return (
    <div className={cn('w-full max-w-full overflow-x-auto overscroll-x-contain', className)}>
      <section aria-label="Tournament bracket" className="relative mx-auto" style={{ width: containerWidth }}>
        <div className="sr-only" aria-live="polite">
          {pageStatus}
        </div>

        <div className="relative" style={{ height: HEADER_H }}>
          <div className="absolute inset-0 overflow-hidden">
            {rounds.map((round, r) => (
              <motion.div
                key={round.name}
                aria-hidden={isInWindow(r, page, visibleCols) ? undefined : true}
                initial={false}
                animate={{ x: colX(r, page), opacity: isInWindow(r, page, visibleCols) ? 1 : 0 }}
                transition={transition}
                className="absolute left-0 top-0 flex h-full items-center justify-center text-xs font-extrabold uppercase tracking-[0.06em] text-brand-dark"
                style={{ width: CARD_W }}
              >
                {round.name}
              </motion.div>
            ))}
          </div>
          {page > 0 && (
            <button
              type="button"
              onClick={() => setPage((p) => clamp(p - 1, 0, maxPage))}
              aria-label="Previous round"
              style={{ left: PAD_X }}
              className="group absolute top-1/2 z-10 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full outline-none"
            >
              <span className="grid size-9 place-items-center rounded-full text-muted transition-colors group-hover:bg-brand-soft group-hover:text-brand-dark">
                <ChevronLeft className="size-5" />
              </span>
            </button>
          )}
          {page < maxPage && (
            <button
              type="button"
              onClick={() => setPage((p) => clamp(p + 1, 0, maxPage))}
              aria-label="Next round"
              style={{ right: PAD_X }}
              className="group absolute top-1/2 z-10 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full outline-none"
            >
              <span className="grid size-9 place-items-center rounded-full text-muted transition-colors group-hover:bg-brand-soft group-hover:text-brand-dark">
                <ChevronRight className="size-5" />
              </span>
            </button>
          )}
        </div>

        <motion.div
          className="relative overflow-hidden"
          initial={false}
          animate={{ height: containerHeight }}
          transition={transition}
          style={{ width: containerWidth }}
        >
          {connectors.map((c) => (
            <BracketConnector key={c.key} connector={c} transition={transition} />
          ))}

          {rounds.map((round, r) => {
            const roundVisible = isInWindow(r, page, visibleCols);
            return (
              <ul
                key={round.name}
                aria-label={round.name}
                aria-hidden={roundVisible ? undefined : true}
                className="m-0 list-none p-0"
              >
                {round.matches.map((match, k) => (
                  <motion.li
                    key={match.id}
                    aria-label={matchLabel(round.name, match)}
                    initial={false}
                    animate={{ x: colX(r, page), y: cy[r][k] - CARD_H / 2, opacity: roundVisible ? 1 : 0 }}
                    transition={transition}
                    className="absolute left-0 top-0"
                    style={{ willChange: 'transform' }}
                  >
                    <MatchCard match={match} />
                  </motion.li>
                ))}
              </ul>
            );
          })}
        </motion.div>

        {thirdPlace && (
          <div className="mt-8 border-t border-line pt-6" style={{ paddingLeft: PAD_X }}>
            <ul aria-label={thirdPlaceLabel} className="m-0 list-none p-0">
              <li aria-label={matchLabel(thirdPlaceLabel, thirdPlace)}>
                <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.06em] text-muted">{thirdPlaceLabel}</p>
                <MatchCard match={thirdPlace} />
              </li>
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

export default KnockoutBracket;
