import { useState } from 'react';
import { useSimulateMutation, type SimulateBody } from '@/hooks/useQueries';
import { useAppSelector } from '@/store/hooks';

const btn =
  'rounded-md border border-line-strong bg-white px-3 py-2 text-[0.82rem] font-bold text-ink transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-55';

export function AdminControls({ matchId }: { matchId: string }) {
  const token = useAppSelector((s) => s.auth.token) ?? '';
  const [note, setNote] = useState('');
  const mutation = useSimulateMutation(matchId, token);

  const run = (body: SimulateBody, done: string) => {
    mutation.mutate(body, {
      onSuccess: () => setNote(done),
      onError: (err) => setNote(err instanceof Error ? err.message : String(err)),
    });
  };

  const busy = mutation.isPending;

  return (
    <section className="rounded-lg border border-line bg-white p-3" aria-labelledby="admin-title">
      <h2 id="admin-title" className="inline-flex items-center gap-1.5 text-[0.9rem] font-extrabold">Match controls</h2>

      <div className="my-2.5 flex flex-wrap gap-1.5">
        <button className={btn} disabled={busy} onClick={() => run({ action: 'start' }, 'Match resumed.')}>
          Resume match
        </button>
        <button className={btn} disabled={busy} onClick={() => run({ action: 'stop' }, 'Match paused.')}>
          Pause match
        </button>
        <button
          className={btn}
          disabled={busy}
          onClick={() =>
            confirm('Abandon this match and start a new one for every fan?') &&
            run({ action: 'reset' }, 'New match started.')
          }
        >
          Start new match
        </button>
      </div>

      <label className="flex flex-col gap-1 text-[0.78rem] text-muted">
        Time between balls
        <select
          className="rounded-md border border-line-strong px-2 py-1.5 text-ink"
          defaultValue=""
          disabled={busy}
          onChange={(e) => run({ action: 'speed', intervalMs: Number(e.target.value) }, 'Speed changed.')}
        >
          <option value="" disabled>Choose</option>
          <option value="5000">5 seconds (default)</option>
          <option value="500">0.5 seconds</option>
          <option value="1000">1 second</option>
          <option value="2500">2.5 seconds</option>
        </select>
      </label>

      <p className="mt-2 text-[0.78rem] font-semibold text-brand-dark" role="status">{note}</p>
    </section>
  );
}
