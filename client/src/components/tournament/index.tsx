import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Award, CheckCircle2, Radio, Trophy, X } from 'lucide-react';
import ParticleRays from '@/components/particle-rays/ParticleRays';
import { KnockoutBracket, type Match as BracketMatch, type Round } from '@/components/ui/knockout-bracket';
import { LeaderboardCard } from '@/components/ui/leaderboard-card';
import { api } from '@/lib/api';
import { fireFirecrackers, stopFirecrackers } from '@/lib/firecrackers';
import type { Derived, MatchView } from '@/lib/match';
import { teamShort } from '@/lib/stats';
import { teamLogoUrl } from '@/lib/teamLogos';
import { TeamBadge } from '@/ui/team-badge';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { openPastMatch } from '@/store/matchSlice';
import { PastMatchDetail } from './PastMatchDetail';
import { PastTournamentsSection } from './PastTournamentsSection';

const CHAMPION_CELEBRATION_MS = 120_000;

function formatNrr(value: number): string {
  return value >= 0 ? `+${value.toFixed(3)}` : value.toFixed(3);
}

function scoreLabel(runs: number | null, wickets: number | null, overs: number | null): string {
  if (runs == null) return '—';
  const wk = wickets != null ? `/${wickets}` : '';
  const ov = overs != null ? ` (${overs})` : '';
  return `${runs}${wk}${ov}`;
}

export function Tournament({
  view,
  derived,
  defaultTab = 'overview',
}: {
  view: MatchView;
  derived: Derived;
  defaultTab?: 'overview' | 'past';
}) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const reduxPastId = useAppSelector((s) => s.match.selectedPastMatchId);
  const [tab, setTab] = useState<'overview' | 'past'>(defaultTab);
  const [selectedPastId, setSelectedPastId] = useState<number | null>(reduxPastId);
  const [showChampion, setShowChampion] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    setTab(defaultTab);
    setSelectedPastId(defaultTab === 'past' ? reduxPastId : null);
  }, [defaultTab, reduxPastId]);

  const query = useQuery({
    queryKey: ['tournament'],
    queryFn: () => api.tournament(),
    refetchInterval: 10_000,
    refetchOnWindowFocus: false,
  });

  // Immediately refresh tournament standings & bracket whenever the server advances a match cycle.
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ['tournament'] });
  }, [derived.state.cycle, queryClient]);

  const data = query.data;
  const teamByName = useMemo(
    () => new Map((data?.teams ?? []).map((t) => [t.name, t])),
    [data?.teams],
  );

  const liveHome = teamShort(view.detail.teamA);
  const liveAway = teamShort(view.detail.teamB);
  const currentCard = derived.cards.find((c) => c.innings === derived.state.current.innings);
  const liveBatting = teamShort(derived.names[derived.state.current.battingTeam]);
  const liveScoreText = `${liveBatting} ${derived.state.current.runs}/${derived.state.current.wickets} (${currentCard?.overs ?? '0.0'} ov)`;

  const fixtures = data?.fixtures ?? [];
  const pastMatches = useMemo(
    () => fixtures.filter((f) => f.status === 'completed').reverse(),
    [fixtures],
  );

  const toBracketMatch = (id: number): BracketMatch => {
    const f = fixtures.find((m) => m.id === id);
    if (!f) {
      return { id: String(id), status: 'upcoming', badge: 'TBD', home: { team: null, score: null }, away: { team: null, score: null } };
    }
    const homeTeam = f.teamA ? teamByName.get(f.teamA) : undefined;
    const awayTeam = f.teamB ? teamByName.get(f.teamB) : undefined;
    const finished = f.status === 'completed';
    return {
      id: String(f.id),
      date: f.label,
      status: finished ? 'finished' : 'upcoming',
      badge: finished ? 'COMPLETED' : f.status === 'live' ? 'LIVE' : 'TBD',
      winner: finished && f.winner ? (f.winner === f.teamA ? 'home' : 'away') : undefined,
      home: {
        team: f.teamA
          ? { name: f.teamA, logo: teamLogoUrl(f.teamA), code: homeTeam?.short ?? teamShort(f.teamA), color: homeTeam?.color ?? '#009270' }
          : null,
        score: f.homeRuns,
        overs: f.homeOvers,
      },
      away: {
        team: f.teamB
          ? { name: f.teamB, logo: teamLogoUrl(f.teamB), code: awayTeam?.short ?? teamShort(f.teamB), color: awayTeam?.color ?? '#009270' }
          : null,
        score: f.awayRuns,
        overs: f.awayOvers,
      },
    };
  };

  const rounds: Round[] = useMemo(
    () => [
      { name: 'Semi-finals', matches: [toBracketMatch(13), toBracketMatch(14)] },
      { name: 'Grand Final', matches: [toBracketMatch(16)] },
    ],
    [fixtures, teamByName],
  );

  const groupFixtures = useMemo(
    () => fixtures.filter((f) => f.stage === 'group'),
    [fixtures],
  );
  const fixturesScrollRef = useRef<HTMLDivElement>(null);
  const liveFixtureRef = useRef<HTMLDivElement>(null);
  const liveFixtureId = groupFixtures.find((f) => f.status === 'live')?.id ?? null;

  useEffect(() => {
    const container = fixturesScrollRef.current;
    const card = liveFixtureRef.current;
    if (!container || !card) return;
    const left = card.offsetLeft - container.offsetLeft - (container.clientWidth - card.clientWidth) / 2;
    container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [liveFixtureId]);

  const thirdPlaceMatch = useMemo(() => toBracketMatch(15), [fixtures, teamByName]);

  const champion = data?.champion ?? null;

  const finalRankings = useMemo(() => {
    const combined = [...(data?.groupA ?? []), ...(data?.groupB ?? [])].sort(
      (a, b) => b.points - a.points || b.won - a.won || b.nrr - a.nrr || a.team.name.localeCompare(b.team.name),
    );
    return combined.map((row, idx) => ({
      userId: row.team.id,
      rank: idx + 1,
      userName: `${row.team.name} (${row.team.short})`,
      byline: `Group ${row.team.group} | P ${row.played} | W ${row.won} | NRR ${formatNrr(row.nrr)}`,
      value: row.points,
      displayed: true,
    }));
  }, [data?.groupA, data?.groupB]);

  useEffect(() => {
    if (champion) {
      setShowChampion(true);
      fireFirecrackers(CHAMPION_CELEBRATION_MS);
    }
    return () => stopFirecrackers();
  }, [champion]);

  const renderGroupTable = (group: 'A' | 'B', rows: NonNullable<typeof data>['groupA']) => (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
      <div className="flex items-center justify-between border-b border-line bg-[#f7faf8] px-4 py-2.5">
        <h3 className="text-sm font-extrabold text-ink">Group {group}</h3>
        <span className="text-[0.68rem] font-bold uppercase tracking-[0.06em] text-muted">Top 2 Qualify</span>
      </div>
      <table className="w-full min-w-[380px] text-left text-xs sm:text-sm">
        <thead className="border-b border-line bg-[#fbfcfb] text-[0.7rem] font-extrabold uppercase text-muted">
          <tr>
            <th className="px-3 py-2">#</th>
            <th className="px-3 py-2">Team</th>
            <th className="px-2 py-2 text-center">P</th>
            <th className="px-2 py-2 text-center">W</th>
            <th className="px-2 py-2 text-center">L</th>
            <th className="px-2 py-2 text-center">Pts</th>
            <th className="px-3 py-2 text-right">NRR</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef2ef]">
          {rows.map((r, idx) => (
            <tr key={r.team.id} className={r.qualified ? 'bg-brand-soft/35' : ''}>
              <td className="px-3 py-2.5 font-bold tabular-nums text-muted">{idx + 1}</td>
              <td className="px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <TeamBadge name={r.team.name} size="sm" />
                  <span className="hidden truncate font-bold text-ink sm:inline">{r.team.name}</span>
                  <span className="truncate font-bold text-ink sm:hidden">{r.team.short}</span>
                  {r.qualified && (
                    <span className="rounded bg-brand px-1.5 py-0.5 text-[9px] font-extrabold text-white">Q</span>
                  )}
                </div>
              </td>
              <td className="px-2 py-2.5 text-center tabular-nums">{r.played}</td>
              <td className="px-2 py-2.5 text-center font-bold tabular-nums text-brand-dark">{r.won}</td>
              <td className="px-2 py-2.5 text-center tabular-nums text-danger">{r.lost}</td>
              <td className="px-2 py-2.5 text-center font-extrabold tabular-nums text-ink">{r.points}</td>
              <td className={`px-3 py-2.5 text-right font-bold tabular-nums ${r.nrr >= 0 ? 'text-brand-dark' : 'text-danger'}`}>
                {formatNrr(r.nrr)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  if (query.isLoading) {
    return (
      <div className="flex flex-col gap-4" role="status" aria-label="Loading tournament">
        <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
          <div className="h-5 w-56 animate-pulse rounded bg-[#eef2ef]" />
          <div className="mt-2 h-3.5 w-40 animate-pulse rounded bg-[#f2f5f3]" />
        </div>
        {tab === 'past' ? (
          <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
            <div className="mb-3 h-4 w-28 animate-pulse rounded bg-[#eef2ef]" />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-xl border border-line bg-[#fbfcfb] p-4">
                  <div className="mb-3 flex justify-between">
                    <div className="h-3 w-24 animate-pulse rounded bg-[#eef2ef]" />
                    <div className="h-4 w-20 animate-pulse rounded-full bg-[#eef2ef]" />
                  </div>
                  <div className="flex items-center justify-center gap-6 py-2">
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="size-10 animate-pulse rounded-full bg-[#eef2ef]" />
                      <div className="h-3 w-12 animate-pulse rounded bg-[#eef2ef]" />
                    </div>
                    <div className="h-6 w-9 animate-pulse rounded-full bg-[#eef2ef]" />
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="size-10 animate-pulse rounded-full bg-[#eef2ef]" />
                      <div className="h-3 w-12 animate-pulse rounded bg-[#eef2ef]" />
                    </div>
                  </div>
                  <div className="mt-3 h-3 w-40 mx-auto animate-pulse rounded bg-[#eef2ef]" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[0, 1].map((g) => (
              <div key={g} className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                <div className="h-9 animate-pulse border-b border-line bg-[#f7faf8]" />
                <div className="space-y-2 p-3">
                  {[0, 1, 2, 3].map((r) => (
                    <div key={r} className="flex items-center justify-between gap-2 py-1">
                      <div className="flex items-center gap-2">
                        <div className="size-6 animate-pulse rounded-full bg-[#eef2ef]" />
                        <div className="h-3.5 w-28 animate-pulse rounded bg-[#eef2ef]" />
                      </div>
                      <div className="h-3.5 w-20 animate-pulse rounded bg-[#eef2ef]" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        <span className="sr-only">Loading tournament…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-card">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
              <Trophy size={18} className="text-brand" aria-hidden="true" />
              Krikbuzz T20 Champions Cup
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[0.68rem] font-extrabold uppercase text-danger">
              <Radio size={11} className="animate-pulse" aria-hidden="true" />
              Live | {liveHome} vs {liveAway}
            </span>
          </div>
          <p className="mt-0.5 text-xs font-semibold text-muted">
            {pastMatches.length}/{fixtures.length || 16} played | Match: {derived.state.cycle} | {liveScoreText}
          </p>
        </div>
      </section>

      {tab === 'overview' ? (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {renderGroupTable('A', data?.groupA ?? [])}
            {renderGroupTable('B', data?.groupB ?? [])}
          </div>

          {/* Standalone Group Stage Fixtures (all 12 matches, scrollable without scrollbar) */}
          {groupFixtures.length > 0 && (
            <section className="rounded-2xl border border-line bg-white p-4 shadow-card">
              <div className="mb-3">
                <h3 className="text-sm font-extrabold text-ink">Group Stage Fixtures (Matches 1–12)</h3>
              </div>
              <div ref={fixturesScrollRef} className="relative flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {groupFixtures.map((m) => (
                  <div
                    key={m.id}
                    ref={m.status === 'live' ? liveFixtureRef : undefined}
                    className={`w-[210px] shrink-0 rounded-xl border p-3 text-xs ${
                      m.status === 'live'
                        ? 'border-red-200 bg-red-50/30 shadow-xs'
                        : 'border-line bg-[#fbfcfb]'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="truncate font-bold text-muted">{m.label}</span>
                      <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${m.status === 'completed' ? 'bg-brand-soft text-brand-dark' : m.status === 'live' ? 'bg-red-50 text-danger' : 'bg-[#eef1ef] text-muted'}`}>
                        {m.status === 'completed' ? 'COMPLETED' : m.status === 'live' ? 'LIVE' : 'UPCOMING'}
                      </span>
                    </div>
                    <p className="flex items-center justify-between gap-2 font-bold text-ink">
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                        {m.teamA && <TeamBadge name={m.teamA} size="xs" />}
                        <span className="truncate">{m.teamA ? teamShort(m.teamA) : 'TBD'}</span>
                      </span>
                      <span className="tabular-nums text-muted">{m.homeRuns != null ? `${m.homeRuns} (${m.homeOvers})` : '—'}</span>
                    </p>
                    <p className="mt-1 flex items-center justify-between gap-2 font-bold text-ink">
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                        {m.teamB && <TeamBadge name={m.teamB} size="xs" />}
                        <span className="truncate">{m.teamB ? teamShort(m.teamB) : 'TBD'}</span>
                      </span>
                      <span className="tabular-nums text-muted">{m.awayRuns != null ? `${m.awayRuns} (${m.awayOvers})` : '—'}</span>
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-line bg-white p-4 shadow-card">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-ink">Knockout Bracket</h3>
              </div>
              {champion && (
                <button
                  type="button"
                  onClick={() => {
                    setShowChampion(true);
                    fireFirecrackers(CHAMPION_CELEBRATION_MS);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#071a15] px-3 py-1.5 text-xs font-bold text-[#ffcc00]"
                >
                  <Award size={13} /> View Champion &amp; Leaderboard
                </button>
              )}
            </div>
            <div className="w-full py-2">
              <KnockoutBracket
                rounds={rounds}
                initialRound={0}
                thirdPlace={thirdPlaceMatch}
                thirdPlaceLabel="Third place play-off"
              />
            </div>
          </section>
        </>
      ) : selectedPastId != null ? (
        <PastMatchDetail
          fixtureId={selectedPastId}
          onBack={() => {
            setSelectedPastId(null);
            dispatch(openPastMatch(null));
          }}
        />
      ) : (
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card">
          <h3 className="mb-3 text-base font-extrabold text-ink">Past Matches</h3>
          {pastMatches.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              Current live match: <strong className="text-ink">{view.detail.teamA} vs {view.detail.teamB}</strong> ({liveScoreText}). Completed results will appear here automatically.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {pastMatches.map((m) => {
                const margin =
                  m.resultText ??
                  (m.winner && m.homeRuns != null && m.awayRuns != null
                    ? m.homeRuns === m.awayRuns
                      ? 'Match tied'
                      : `${teamShort(m.winner)} won by ${Math.abs(m.homeRuns - m.awayRuns)} run${Math.abs(m.homeRuns - m.awayRuns) === 1 ? '' : 's'}`
                    : m.winner
                      ? `${teamShort(m.winner)} won`
                      : null);
                return (
                  <article
                    key={m.id}
                    className="cursor-pointer rounded-xl border border-line bg-[#fbfcfb] p-4 transition-colors hover:border-brand/60 hover:bg-white"
                    onClick={() => {
                      dispatch(openPastMatch(m.id));
                      navigate(`/past/${m.id}`);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        dispatch(openPastMatch(m.id));
                        navigate(`/past/${m.id}`);
                      }
                    }}
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="text-[0.7rem] font-extrabold uppercase tracking-[0.05em] text-muted">
                        {m.label.replace('·', '|')}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[0.65rem] font-extrabold uppercase text-brand-dark">
                        <CheckCircle2 size={11} /> Completed
                      </span>
                    </div>

                    <div className="flex items-center justify-center gap-4 sm:gap-6">
                      <div className={`flex min-w-0 flex-1 flex-col items-center gap-1 text-center ${m.winner === m.teamA ? 'opacity-100' : 'opacity-70'}`}>
                        {m.teamA && <TeamBadge name={m.teamA} size="lg" />}
                        <span className="truncate text-xs font-extrabold text-ink">{m.teamA ? teamShort(m.teamA) : 'TBD'}</span>
                        <span className="text-sm font-black tabular-nums text-ink">{scoreLabel(m.homeRuns, m.homeWickets, m.homeOvers)}</span>
                      </div>

                      <span className="shrink-0 rounded-full bg-[#eef2ef] px-2.5 py-1 text-[11px] font-black uppercase text-muted">
                        vs
                      </span>

                      <div className={`flex min-w-0 flex-1 flex-col items-center gap-1 text-center ${m.winner === m.teamB ? 'opacity-100' : 'opacity-70'}`}>
                        {m.teamB && <TeamBadge name={m.teamB} size="lg" />}
                        <span className="truncate text-xs font-extrabold text-ink">{m.teamB ? teamShort(m.teamB) : 'TBD'}</span>
                        <span className="text-sm font-black tabular-nums text-ink">{scoreLabel(m.awayRuns, m.awayWickets, m.awayOvers)}</span>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-line pt-2.5 text-center">
                      {margin && <p className="text-xs font-extrabold text-brand-dark">{margin}</p>}
                      {m.mvpName && (
                        <p className="mt-1 text-[0.7rem] font-semibold text-muted">
                          MVP: <span className="font-bold text-ink">{m.mvpName}</span>
                          {m.mvpStat ? ` (${m.mvpStat})` : ''}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <PastTournamentsSection />

      {/* Full-Screen Champion Celebration + LeaderboardCard (ONLY shown after tournament ends) */}
      {showChampion && champion && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-[#071a15] px-4 py-10 text-white"
          role="dialog"
          aria-modal="true"
          aria-label="Tournament champion celebration and final leaderboard"
        >
          <div className="pointer-events-none fixed inset-0" aria-hidden="true">
            <ParticleRays
              color="#009270"
              particleColor="#ffcc00"
              spread={1.3}
              particleCount={9500}
              sparkle={1}
              rippleStrength={1}
              intro
            />
          </div>
          <button
            type="button"
            onClick={() => {
              stopFirecrackers();
              setShowChampion(false);
            }}
            className="fixed top-5 right-5 z-20 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm hover:bg-white/20"
            aria-label="Close champion celebration"
          >
            <X size={14} /> Close
          </button>

          <div className="relative z-10 flex w-full max-w-3xl flex-col items-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em] text-[#ffcc00] backdrop-blur-sm">
              <Trophy size={14} /> T20 Tournament Champion
            </span>
            <div className="mt-5 grid size-28 place-items-center rounded-full border-4 border-[#ffcc00] bg-white/10 p-3 shadow-[0_0_55px_rgba(255,204,0,0.5)] backdrop-blur-sm">
              <TeamBadge name={champion} size="xl" />
            </div>
            <h2 className="mt-4 text-center text-3xl font-black tracking-tight text-white sm:text-5xl">
              {champion}
            </h2>
            <p className="mt-1.5 text-center text-sm font-semibold text-[#d1fae5] sm:text-base">
              Winners of the Krikbuzz T20 Champions Cup 2026
            </p>

            <div className="mt-8 w-full text-left text-ink">
              <LeaderboardCard
                title="Final Tournament Leaderboard"
                fromDate={new Date()}
                toDate={new Date()}
                podiumRankings={finalRankings.slice(0, 3).map((r) => ({
                  userId: r.userId,
                  userName: r.userName,
                  rank: r.rank,
                  value: r.value,
                }))}
                rankings={finalRankings}
              />
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
