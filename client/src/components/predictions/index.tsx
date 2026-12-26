import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trophy, Lock, CheckCircle2 } from "lucide-react";

import type { Derived } from "@/lib/match";
import { api } from "@/lib/api";
import { teamShort } from "@/lib/stats";
import { useAuthGate } from "@/hooks/useAuthGate";
import { useAppSelector } from "@/store/hooks";

import { LoginRequired, LoginRequiredSkeleton } from "@/ui/login-required";
import { EmptyState } from "@/ui/empty";
import { LeaderboardSkeleton } from "@/ui/skeletons";
import { CricketError } from "@/ui/cricket-error";

import { LeaderboardCard } from "@/components/ui/leaderboard-card";
import { DonutChart } from "@/components/ui/chart-donut";

import type { TeamSide, TeamVoteKind } from "@/types/api";

const BUCKETS = ["0-5", "6-10", "11+"] as const;

type Bucket = (typeof BUCKETS)[number];

type SavedPrediction = {
  innings: number;
  over: number;
  bucket: string;
};

export function Predictions({
  derived,
  matchId,
  readOnly = false,
}: {
  derived: Derived;
  matchId: string;
  readOnly?: boolean;
}) {
  const { user, loading } = useAuthGate();
  const navigate = useNavigate();

  const token = useAppSelector((s) => s.auth.token);
  const queryClient = useQueryClient();

  // User selections
  const [bucket, setBucket] = useState<Bucket>("6-10");
  const [selectedWinner, setSelectedWinner] = useState<TeamSide | null>(null);

  // Successfully submitted over prediction
  const [saved, setSaved] = useState<SavedPrediction | null>(null);
  const [boardScope, setBoardScope] = useState<"match" | "all">("match");

  const nextOver = derived.thisOver.number + 1;
  const innings = derived.cards.at(-1)?.innings ?? 1;

  const board = useQuery({
    queryKey: ["leaderboard", matchId, boardScope],
    queryFn: () => api.leaderboard(matchId, boardScope),
    enabled: Boolean(user),
    placeholderData: (prev) => prev,
    refetchInterval: 10000,
    refetchOnWindowFocus: false,
  });

  const teamPoll = useQuery({
    queryKey: ["team-votes", matchId],
    queryFn: () => api.teamVotes(matchId, token ?? undefined),
    placeholderData: (prev) => prev,
    refetchInterval: 10000,
    refetchOnWindowFocus: false,
  });

  // Over prediction mutation
  const predict = useMutation({
    mutationFn: () =>
      api.predict(matchId, token!, {
        innings,
        over: nextOver,
        bucket,
      }),

    onSuccess: (res) => {
      setSaved({
        innings,
        over: res.prediction.over,
        bucket: res.prediction.bucket,
      });

      void board.refetch();
    },
  });

  // Winner prediction and separate fan support poll
  const vote = useMutation({
    mutationFn: ({ kind, team }: { kind: TeamVoteKind; team: TeamSide }) =>
      api.voteTeam(matchId, token!, kind, team),

    onSuccess: (snapshot) => {
      queryClient.setQueryData(["team-votes", matchId], snapshot);
    },
  });

  if (loading) {
    return <LoginRequiredSkeleton />;
  }

  if (!user) {
    return (
      <LoginRequired
        label="Predictions"
        title="Call it before it happens"
        description="Make your picks and follow the leaderboard. Log in to join in."
        sideHeading="What you can predict"
        examples={[
          "Who wins the match?",
          "Runs in the next over",
          "Follow live fan polls",
        ]}
        lockedInputText="Log in to lock your pick"
        onLogin={() => navigate("/login")}
        onSignup={() => navigate("/login?mode=signup")}
      />
    );
  }

  const rows = board.data?.leaderboard ?? [];
  const scoredRows = rows.filter((r) => r.points > 0);
  const busy = predict.isPending;

  const teamLabels: Record<TeamSide, string> = {
    A: derived.names.A,
    B: derived.names.B,
  };

  const inningsState = derived.state.current;
  const battingTeamName = teamLabels[inningsState.battingTeam];

  const ballsLeft = Math.max(
    0,
    derived.state.oversPerInnings * 6 - inningsState.legalBalls,
  );

  const runsNeeded =
    inningsState.target === null
      ? null
      : Math.max(0, inningsState.target - inningsState.runs);

  const currentOvers = `${Math.floor(inningsState.legalBalls / 6)}.${inningsState.legalBalls % 6}`;

  const currentRR = Number(derived.cards.at(-1)?.runRate ?? 7.5) || 7.5;

  // -----------------------------------------
  // AI MATCH WINNER PROBABILITY
  // -----------------------------------------

  let battingWinPct = 55;

  if (inningsState.innings === 2 && runsNeeded !== null) {
    const rrr =
      ballsLeft > 0 ? (runsNeeded * 6) / ballsLeft : runsNeeded > 0 ? 36 : 0;

    const raw =
      1 /
      (1 +
        Math.exp((rrr - currentRR) * 0.6 + (inningsState.wickets - 3) * 0.25));

    battingWinPct = Math.round(Math.max(8, Math.min(92, raw * 100)));
  } else {
    const raw = 50 + (currentRR - 7.5) * 4 - inningsState.wickets * 3;

    battingWinPct = Math.round(Math.max(20, Math.min(82, raw)));
  }

  const probA =
    inningsState.battingTeam === "A" ? battingWinPct : 100 - battingWinPct;

  const probB = 100 - probA;

  const favoredTeam = probA >= probB ? teamLabels.A : teamLabels.B;

  const favoredPct = Math.max(probA, probB);

  // -----------------------------------------
  // AI NEXT OVER RUN PROBABILITY
  // -----------------------------------------

  const lowPct = Math.round(
    Math.max(12, Math.min(45, 34 - (currentRR - 7) * 3)),
  );

  const highPct = Math.round(
    Math.max(14, Math.min(45, 18 + (currentRR - 7) * 3.5)),
  );

  const midPct = 100 - lowPct - highPct;

  const likelyBucket =
    midPct >= lowPct && midPct >= highPct
      ? "6-10"
      : highPct > lowPct
        ? "11+"
        : "0-5";

  const analysis =
    inningsState.innings === 2 && inningsState.target !== null
      ? `${battingTeamName} need ${runsNeeded} from ${ballsLeft} balls. Current score: ${inningsState.runs}/${inningsState.wickets} after ${currentOvers} overs.`
      : `${favoredTeam} have a stronger estimated win probability (${favoredPct}%). Current scoring rate: ${currentRR.toFixed(2)} runs per over with ${10 - inningsState.wickets} wickets in hand.`;

  // -----------------------------------------
  // USER PREDICTION STATES
  // -----------------------------------------

  const mineWinner = teamPoll.data?.myVotes.winner;

  const activeWinner = mineWinner?.team ?? selectedWinner;

  // Once the winner prediction exists, no more changes.
  const winnerLocked = Boolean(mineWinner || teamPoll.data?.result);

  // Separate fan support vote.
  const myFavorite = teamPoll.data?.myVotes.favorite;

  // Lock the over prediction for this innings + over.
  const overLocked = Boolean(
    saved && saved.innings === innings && saved.over === nextOver,
  );

  const predictionFailure =
    predict.error instanceof Error ? predict.error.message : null;

  const voteFailure = vote.error instanceof Error ? vote.error.message : null;

  return (
    <div className="flex flex-col gap-5">
      {/* =====================================
          PREDICTION MODULES
      ===================================== */}

      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
        {/* =================================
            MATCH WINNER
        ================================= */}

        <section
          className="flex flex-col rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6"
          aria-labelledby="winner-title"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <h3
              id="winner-title"
              className="inline-flex items-center gap-1.5 text-[1.02rem] font-extrabold text-ink"
            >
              <Trophy size={17} className="text-brand" aria-hidden="true" />
              Match Winner
            </h3>

            <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-[0.65rem] font-extrabold text-brand-dark">
              KRIQ
            </span>
          </div>

          <p className="mt-1 text-[0.8rem] text-muted">
            Who is most likely to win this match?
          </p>

          {/* Chart */}
          <div className="my-4 flex items-center justify-center">
            <DonutChart
              title="Krikbuzz AI Match Winner Probability"
              size={190}
              totalLabel="Krikbuzz AI"
              formatValue={(v) => `${v}%`}
              data={[
                {
                  label: teamShort(teamLabels.A),
                  value: probA,
                  color: "#009270",
                },
                {
                  label: teamShort(teamLabels.B),
                  value: probB,
                  color: "#f0a64a",
                },
              ]}
            />
          </div>

          {/* Winner Selection */}
          <div className="mt-auto pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <h4 className="text-[0.92rem] font-extrabold text-ink">
                Who will win?
              </h4>

              <span className="text-[0.7rem] font-semibold text-muted">
                Earn 10 pts
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              {(["A", "B"] as const).map((team) => {
                const selected = activeWinner === team;

                return (
                  <button
                    key={team}
                    type="button"
                    disabled={readOnly || winnerLocked || vote.isPending}
                    title={readOnly ? 'Match already ended' : undefined}
                    aria-pressed={selected}
                    onClick={() => setSelectedWinner(team)}
                    className={`flex min-h-12 items-center justify-center gap-1.5 rounded-xl border px-3 py-3 text-center text-[0.82rem] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${
                      selected
                        ? "border-2 border-brand bg-brand-soft text-brand-dark"
                        : "border-line-strong bg-white text-ink hover:border-brand"
                    }`}
                  >
                    {selected && <CheckCircle2 size={14} />}
                    {teamLabels[team]}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={readOnly || winnerLocked || vote.isPending || !selectedWinner}
              title={readOnly ? 'Match already ended' : undefined}
              onClick={() => {
                if (selectedWinner) {
                  vote.mutate({
                    kind: "winner",
                    team: selectedWinner,
                  });
                }
              }}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-[0.86rem] font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {winnerLocked ? (
                <>
                  <Lock size={15} />
                  Prediction Locked
                </>
              ) : vote.isPending ? (
                "Locking..."
              ) : (
                "Lock Match Prediction"
              )}
            </button>

            {mineWinner && (
              <div
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/25 bg-brand-soft/60 px-3.5 py-2.5"
                role="status"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-white" aria-hidden="true">
                    {mineWinner.points === null ? <Lock size={13} /> : <CheckCircle2 size={14} />}
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[0.65rem] font-extrabold uppercase tracking-[0.06em] text-brand-dark/80">
                      Your Match Pick
                    </span>
                    <strong className="block truncate text-[0.84rem] font-extrabold text-ink">
                      {teamLabels[mineWinner.team]}
                    </strong>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[0.68rem] font-extrabold ${
                    mineWinner.points === null
                      ? 'bg-white text-brand-dark ring-1 ring-brand/20'
                      : mineWinner.points > 0
                        ? 'bg-brand text-white'
                        : 'bg-[#eef2f0] text-muted'
                  }`}
                >
                  {mineWinner.points === null
                    ? 'Awaiting result'
                    : mineWinner.points > 0
                      ? `+${mineWinner.points} pts`
                      : '0 pts'}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* =================================
            NEXT OVER RUNS
        ================================= */}

        <section
          className="flex flex-col rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6"
          aria-labelledby="over-pred-title"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <h3
              id="over-pred-title"
              className="text-[1.02rem] font-extrabold text-ink"
            >
              🏏 Next Over Runs
            </h3>

            <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-[0.65rem] font-extrabold text-brand-dark">
              KRIQ
            </span>
          </div>

          <p className="mt-1 text-[0.8rem] text-muted">
            Predict the total runs in the upcoming over.
          </p>

          {/* Next Over Status */}
          <div className="mt-4 flex justify-end">
            <span className="inline-flex items-center rounded-full border border-line-strong px-3 py-1.5 text-xs text-muted">
              NEXT OVER:
              <span className="ml-1 font-extrabold text-ink">{nextOver}</span>
            </span>
          </div>

          {/* Chart */}
          <div className="my-4 flex items-center justify-center">
            <DonutChart
              title="Krikbuzz AI Next Over Run Distribution"
              size={190}
              totalLabel="Most likely"
              formatValue={(v) => `${v}%`}
              data={[
                {
                  label: "0–5 runs",
                  value: lowPct,
                  color: "#009270",
                },
                {
                  label: "6–10 runs",
                  value: midPct,
                  color: "#3e9ed5",
                },
                {
                  label: "11+ runs",
                  value: highPct,
                  color: "#f0a64a",
                },
              ]}
            />
          </div>

          {/* Prediction Controls */}
          <div className="mt-auto pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <h4 className="text-[0.92rem] font-extrabold text-ink">
                Predict the runs
              </h4>

              <span className="text-[0.7rem] font-semibold text-muted">
                Earn 10 pts
              </span>
            </div>

            <div
              className="mt-2.5 grid grid-cols-3 gap-2.5"
              role="group"
              aria-label="Runs bucket"
            >
              {BUCKETS.map((b) => {
                const selected = bucket === b;

                return (
                  <button
                    key={b}
                    type="button"
                    data-active={selected}
                    aria-pressed={selected}
                    disabled={readOnly || overLocked || busy}
                    title={readOnly ? 'Match already ended' : undefined}
                    onClick={() => setBucket(b)}
                    className={`flex min-h-12 flex-col items-center justify-center rounded-xl border px-2 py-3 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${
                      selected
                        ? "border-2 border-brand bg-brand-soft text-brand-dark"
                        : "border-line-strong bg-white text-ink hover:border-brand"
                    }`}
                  >
                    <strong className="text-[1rem]">{b}</strong>

                    <small className="mt-0.5 text-[0.72rem] text-muted">
                      Runs
                    </small>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={readOnly || busy || overLocked}
              title={readOnly ? 'Match already ended' : undefined}
              onClick={() => predict.mutate()}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-[0.86rem] font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {overLocked ? (
                <>
                  <Lock size={15} />
                  Prediction Locked
                </>
              ) : busy ? (
                "Locking..."
              ) : (
                `Lock Over ${nextOver} Prediction`
              )}
            </button>

            {overLocked && saved && (
              <p
                className="mt-2 flex items-center gap-1.5 text-[0.76rem] font-semibold text-brand-dark"
                role="status"
              >
                <CheckCircle2 size={14} />
                Your pick: {saved.bucket} runs · Locked
              </p>
            )}

            {predictionFailure && (
              <div className="mt-2">
                <CricketError title="That pick did not reach the score desk">
                  {predictionFailure}
                </CricketError>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* =====================================
          VOTE ERROR
      ===================================== */}

      {voteFailure && (
        <CricketError title="Your vote did not reach the score desk">
          {voteFailure}
        </CricketError>
      )}

      {/* =====================================
          SEPARATE FAN SUPPORT POLL
      ===================================== */}

      <section
        className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6"
        aria-labelledby="support-poll-title"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h3 id="support-poll-title" className="text-[1rem] font-extrabold text-ink">
            Fan Support Poll
          </h3>
          <span className="text-[0.72rem] font-semibold text-muted">
            {myFavorite ? "Vote recorded" : "Cast your vote"}
          </span>
        </div>
        <h4 className="mt-1 text-[0.84rem] font-semibold text-muted">
          Which team are you backing?
        </h4>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(["A", "B"] as const).map((team) => {
            const tally = teamPoll.data?.favorite;
            const active = myFavorite?.team === team;
            const percent = team === "A" ? (tally?.percentA ?? 0) : (tally?.percentB ?? 0);
            const count = team === "A" ? (tally?.A ?? 0) : (tally?.B ?? 0);
            return (
              <button
                key={team}
                type="button"
                disabled={readOnly || vote.isPending || Boolean(myFavorite)}
                title={readOnly ? 'Match already ended' : undefined}
                aria-pressed={active}
                onClick={() => vote.mutate({ kind: "favorite", team })}
                className={`rounded-xl border px-3.5 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-75 ${
                  active
                    ? "border-2 border-brand bg-brand-soft"
                    : "border-line-strong bg-white hover:border-brand"
                }`}
              >
                <span className="flex items-center justify-between gap-2 text-[0.84rem] font-bold text-ink">
                  <span className="truncate">{teamLabels[team]}</span>
                  <span className="shrink-0 tabular-nums text-muted">{count} · {percent}%</span>
                </span>
                <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[#e5ece9]">
                  <span
                    className="block h-full rounded-full bg-brand transition-[width] duration-500"
                    style={{ width: `${percent}%` }}
                  />
                </span>
                {(tally?.voters?.[team]?.length ?? 0) > 0 && (
                  <span className="mt-2 flex flex-wrap gap-1">
                    {tally!.voters![team].slice(0, 6).map((voter, idx) => (
                      <span
                        key={`${voter}-${idx}`}
                        className="rounded-full bg-white px-2 py-0.5 text-[0.68rem] font-semibold text-muted ring-1 ring-line"
                      >
                        {voter}
                      </span>
                    ))}
                    {tally!.voters![team].length > 6 && (
                      <span className="rounded-full bg-white px-2 py-0.5 text-[0.68rem] font-bold text-brand-dark ring-1 ring-line">
                        +{tally!.voters![team].length - 6} more
                      </span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* =====================================
          LEADERBOARD
      ===================================== */}

      <section className="w-full">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-[1.02rem] font-extrabold text-ink">
            <Trophy size={16} className="text-brand" aria-hidden="true" />
            Leaderboard
          </h3>
          <div className="inline-flex rounded-lg border border-line bg-white p-0.5" role="tablist" aria-label="Leaderboard scope">
            {(
              [
                { id: "match", label: "This Match" },
                { id: "all", label: "All Time" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={boardScope === opt.id}
                onClick={() => setBoardScope(opt.id)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                  boardScope === opt.id
                    ? "bg-brand text-white"
                    : "text-muted hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {board.isLoading ? (
          <div role="status" aria-label="Loading the leaderboard">
            <LeaderboardSkeleton />
            <span className="sr-only">Loading the leaderboard...</span>
          </div>
        ) : board.isError ? (
          <div className="flex flex-wrap items-center gap-2">
            <CricketError title="The leaderboard is taking a short break">
              The standings could not load just now.
            </CricketError>

            <button
              type="button"
              className="font-bold text-brand"
              onClick={() => void board.refetch()}
            >
              Try again
            </button>
          </div>
        ) : scoredRows.length === 0 ? (
          <EmptyState
            compact
            title={boardScope === "all" ? "No all-time winners yet" : "No winners on the board yet"}
            description="Lock a correct prediction to claim your spot on the leaderboard."
          />
        ) : (
          <LeaderboardCard
            title={boardScope === "all" ? "All-Time Leaderboard" : "Match Leaderboard"}
            fromDate={new Date()}
            toDate={new Date()}
            currentUserId={user.id}
            podiumRankings={scoredRows.slice(0, 3).map((row, idx) => ({
              userId: row.userId,
              userName: row.name,
              rank: idx + 1,
              value: row.points,
            }))}
            rankings={scoredRows.map((row, idx) => ({
              userId: row.userId,
              rank: idx + 1,
              userName: row.name,
              value: row.points,
              displayed: true,
            }))}
          />
        )}
      </section>
    </div>
  );
}
