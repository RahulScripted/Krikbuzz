import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import type { Derived } from '@/lib/match';
import { api } from '@/lib/api';
import { useAuthGate } from '@/hooks/useAuthGate';
import { useAppSelector } from '@/store/hooks';
import { LoginRequired, LoginRequiredSkeleton } from '@/ui/login-required';
import { EmptyState } from '@/ui/empty';
import { CricketError } from '@/ui/cricket-error';
import type { TeamSide, TeamVoteKind } from '@/types/api';

const BUCKETS = ['0-5', '6-10', '11+'] as const;
type Bucket = (typeof BUCKETS)[number];

export function Predictions({ derived, matchId }: { derived: Derived; matchId: string }) {
  const { user, loading } = useAuthGate();
  const navigate = useNavigate();
  const token = useAppSelector((s) => s.auth.token);
  const queryClient = useQueryClient();
  const ballCount = useAppSelector((s) => s.match.view?.balls.length ?? 0);

  const [bucket, setBucket] = useState<Bucket>('6-10');
  const [saved, setSaved] = useState<{ over: number; bucket: string } | null>(null);

  const nextOver = derived.thisOver.number + 1;
  const innings = derived.cards.at(-1)?.innings ?? 1;

  const board = useQuery({
    queryKey: ['leaderboard', matchId, ballCount],
    queryFn: () => api.leaderboard(matchId),
    enabled: Boolean(user),
    refetchOnWindowFocus: false,
  });
  const teamPoll = useQuery({
    queryKey: ['team-votes', matchId, ballCount],
    queryFn: () => api.teamVotes(matchId, token ?? undefined),
    refetchInterval: 4000,
    refetchOnWindowFocus: false,
  });

  const predict = useMutation({
    mutationFn: () => api.predict(matchId, token!, { innings, over: nextOver, bucket }),
    onSuccess: (res) => {
      setSaved({ over: res.prediction.over, bucket: res.prediction.bucket });
      void board.refetch();
    },
  });
  const vote = useMutation({
    mutationFn: ({ kind, team }: { kind: TeamVoteKind; team: TeamSide }) => api.voteTeam(matchId, token!, kind, team),
    onSuccess: (snapshot) => {
      queryClient.setQueryData(['team-votes', matchId, ballCount], snapshot);
    },
  });

  if (loading) return <LoginRequiredSkeleton />;

  if (!user) {
    return (
      <LoginRequired
        label="Predictions"
        title="Call it before it happens"
        description="Make your picks and follow the leaderboard. Log in to join in."
        sideHeading="What you can predict"
        examples={['Who wins the match?', 'Runs in the next over', 'Does a wicket fall next over?']}
        lockedInputText="Log in to lock your pick"
        onLogin={() => navigate('/login')}
        onSignup={() => navigate('/login?mode=signup')}
      />
    );
  }

  const busy = predict.isPending;
  const failure = predict.error instanceof Error ? predict.error.message : null;
  const rows = board.data?.leaderboard ?? [];
  const teamLabels: Record<TeamSide, string> = { A: derived.names.A, B: derived.names.B };
  const inningsState = derived.state.current;
  const ballsLeft = Math.max(0, (derived.state.oversPerInnings * 6) - inningsState.legalBalls);
  const runsNeeded = inningsState.target === null ? null : Math.max(0, inningsState.target - inningsState.runs);
  const currentOvers = `${Math.floor(inningsState.legalBalls / 6)}.${inningsState.legalBalls % 6}`;
  const analysis = inningsState.innings === 2 && inningsState.target !== null
    ? `${teamLabels[inningsState.battingTeam]} need ${runsNeeded} from ${ballsLeft} balls${ballsLeft > 0 ? ` (required rate ${(runsNeeded! * 6 / ballsLeft).toFixed(2)} per over)` : ''}. Current score: ${inningsState.runs}/${inningsState.wickets} after ${currentOvers} overs.`
    : `${teamLabels[inningsState.battingTeam]} are ${inningsState.runs}/${inningsState.wickets} after ${currentOvers} overs, scoring at ${derived.cards.at(-1)?.runRate ?? '0.00'} per over.`;

  return (
    <section className="rounded-lg border border-line bg-white p-3" aria-labelledby="pred-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <h2 id="pred-title" className="inline-flex items-center gap-1.5 text-base font-extrabold text-gray-900">
          <Trophy size={17} aria-hidden="true" /> Over Predictions &amp; Leaderboard
        </h2>
        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[0.7rem] font-extrabold text-brand-dark">
          {board.data ? `Cycle ${board.data.cycle}` : 'Live'}
        </span>
      </div>

      <p className="mb-3 text-[0.86rem] text-muted">
        Predict the runs in <strong>over {nextOver}</strong> before the first ball.
        <strong> 10 pts</strong> for an exact match, <strong>3 pts</strong> for the bucket next to it.
      </p>

      <div className="mb-3 grid grid-cols-3 gap-2.5" role="group" aria-label="Runs bucket">
        {BUCKETS.map((b) => (
          <button
            key={b}
            type="button"
            className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-line-strong bg-white px-2 py-3 text-ink transition-colors hover:border-brand data-[active=true]:border-brand data-[active=true]:bg-brand-soft data-[active=true]:text-brand-dark"
            data-active={bucket === b}
            aria-pressed={bucket === b}
            disabled={busy}
            onClick={() => setBucket(b)}
          >
            <strong className="text-[1.1rem]">{b}</strong>
            <small className="text-[0.74rem] text-muted">runs</small>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          className="inline-flex min-h-11 cursor-pointer items-center rounded-md bg-brand px-4 text-[0.86rem] font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
          disabled={busy}
          onClick={() => predict.mutate()}
        >
          {busy ? 'Locking…' : `Lock my pick for over ${nextOver}`}
        </button>
        {saved && !failure && (
          <p className="text-[0.82rem] font-semibold text-brand-dark" role="status">
            Saved: over {saved.over}, {saved.bucket} runs.
          </p>
        )}
        {failure && (
          <CricketError title="That pick did not reach the score desk">{failure}</CricketError>
        )}
      </div>

      <section className="mt-5 rounded-lg border border-line bg-[#fbfcfb] p-3" aria-labelledby="team-vote-title">
        <div className="mb-2 border-b border-line pb-2">
          <h3 id="team-vote-title" className="text-[0.95rem] font-extrabold text-gray-900">Team calls</h3>
          <p className="mt-0.5 text-[0.78rem] text-muted">Keep the result pick separate from the team you support.</p>
        </div>
        <div className="mb-3 rounded-md bg-white px-3 py-2.5">
          <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.06em] text-muted">Live match analysis</p>
          <p className="mt-1 text-[0.84rem] leading-relaxed text-ink">{analysis}</p>
          <p className="mt-1 text-[0.7rem] text-muted">Based on the live score, wickets, overs and chase requirement.</p>
        </div>
        {teamPoll.isError && <CricketError title="Team votes are taking a short break">The current team vote could not be loaded.</CricketError>}
        {(['winner', 'favorite'] as const).map((kind) => {
          const tally = teamPoll.data?.[kind === 'winner' ? 'outcome' : 'favorite'];
          const mine = teamPoll.data?.myVotes[kind];
          const locked = kind === 'winner' && Boolean(teamPoll.data?.result);
          const title = kind === 'winner' ? 'Who will win?' : 'Which team are you backing?';
          return (
            <div className="mb-3 last:mb-0" key={kind}>
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1">
                <h4 className="text-[0.84rem] font-extrabold text-ink">{title}</h4>
                {kind === 'winner' && <span className="text-[0.7rem] font-semibold text-muted">Correct call earns 10 points</span>}
                {kind === 'favorite' && <span className="text-[0.7rem] font-semibold text-muted">Change your support vote any time</span>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['A', 'B'] as const).map((team) => {
                  const active = mine?.team === team;
                  const percent = team === 'A' ? tally?.percentA ?? 0 : tally?.percentB ?? 0;
                  const count = team === 'A' ? tally?.A ?? 0 : tally?.B ?? 0;
                  return (
                    <button
                      key={team}
                      type="button"
                      disabled={vote.isPending || locked}
                      aria-pressed={active}
                      onClick={() => vote.mutate({ kind, team })}
                      className="min-h-11 rounded-lg border border-line-strong bg-white px-2.5 py-2 text-left transition-[border-color,background-color,transform] duration-200 hover:-translate-y-px hover:border-brand disabled:cursor-not-allowed disabled:opacity-60 aria-pressed:border-brand aria-pressed:bg-brand-soft"
                    >
                      <span className="flex items-center justify-between gap-1 text-[0.76rem] font-bold text-ink">
                        <span className="truncate">{teamLabels[team]}</span>
                        <span className="shrink-0 tabular-nums">{count} · {percent}%</span>
                      </span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#e5ece9]">
                        <span className="block h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${percent}%` }} />
                      </span>
                      {active && <span className="mt-1 block text-[0.66rem] font-extrabold text-brand-dark">Your vote</span>}
                    </button>
                  );
                })}
              </div>
              {kind === 'winner' && mine && (
                <p className="mt-1.5 text-[0.72rem] font-semibold text-brand-dark" role="status">
                  Your result call: {teamLabels[mine.team]} · {mine.points === null ? 'waiting for the result' : `${mine.points} points`}
                </p>
              )}
            </div>
          );
        })}
        {vote.error instanceof Error && <CricketError title="Your team vote did not reach the score desk">{vote.error.message}</CricketError>}
      </section>

      <h3 className="mt-5 mb-2 text-[0.92rem] font-extrabold text-gray-900">Leaderboard</h3>
      {board.isLoading ? (
        <div className="flex flex-col gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-8 animate-pulse rounded bg-[#eff4f2]" />
          ))}
        </div>
      ) : board.isError ? (
        <div className="flex flex-wrap items-center gap-2">
          <CricketError title="The leaderboard is taking a short break">The standings could not load just now.</CricketError>
          <button type="button" className="font-bold text-brand" onClick={() => void board.refetch()}>
            Try again
          </button>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState compact title="No picks yet" description="Be the first fan to lock a pick for the next over." />
      ) : (
        <table className="w-full text-[0.84rem]">
          <caption className="sr-only">Fan leaderboard for this match</caption>
          <thead>
            <tr className="text-left text-[0.74rem] text-muted">
              <th scope="col" className="w-10 py-1 font-semibold">#</th>
              <th scope="col" className="py-1 font-semibold">Fan</th>
              <th scope="col" className="w-16 py-1 text-right font-semibold">Points</th>
              <th scope="col" className="hidden w-20 py-1 text-right font-semibold sm:table-cell">Exact</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 10).map((row) => (
              <tr key={row.userId} className="border-t border-[#f0f3f1]">
                <td className="py-1.5 tabular-nums text-muted">{row.rank}</td>
                <td className="py-1.5 font-semibold text-ink">
                  {row.name}
                  {row.userId === user.id && <span className="ml-1 text-[0.72rem] text-brand">(you)</span>}
                </td>
                <td className="py-1.5 text-right font-extrabold tabular-nums text-brand-dark">{row.points}</td>
                <td className="hidden py-1.5 text-right tabular-nums text-muted sm:table-cell">{row.exact}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
