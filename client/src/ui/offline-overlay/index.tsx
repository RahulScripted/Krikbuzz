import { useEffect, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { teamShort } from '@/lib/stats';
import { TeamBadge } from '@/ui/team-badge';

/**
 * Full-screen offline screen that appears immediately when the browser loses network
 * (including DevTools "Offline" mode), with an option to browse the last cached scorecard.
 */
export function OfflineOverlay() {
  const [offline, setOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));
  const [dismissed, setDismissed] = useState(false);
  const view = useAppSelector((s) => s.match.view);

  useEffect(() => {
    const onOffline = () => {
      setOffline(true);
      setDismissed(false);
    };
    const onOnline = () => {
      setOffline(false);
      setDismissed(false);
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!offline) return null;

  // Compact top bar if the user chose to inspect the cached scorecard while offline.
  if (dismissed) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-3 left-1/2 z-[110] flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900 shadow-lg"
      >
        <WifiOff size={14} className="shrink-0 text-amber-600" aria-hidden="true" />
        <span>Offline — showing last cached score</span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="cursor-pointer rounded-full bg-amber-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white hover:bg-amber-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const lastBall = view?.balls.at(-1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="You are offline"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#f1f4f2] p-4"
    >
      <main className="w-full max-w-[440px] rounded-2xl border border-line bg-white p-6 text-center shadow-[0_14px_40px_rgba(16,32,26,0.09)] sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[0.7rem] font-extrabold uppercase tracking-[0.08em] text-amber-800">
          <WifiOff size={13} aria-hidden="true" />
          No Network Detected
        </span>

        <h1 className="mt-4 text-xl font-black tracking-tight text-ink sm:text-2xl">
          You&apos;re offline right now
        </h1>
        <p className="mt-2 text-[0.86rem] leading-relaxed text-muted">
          We never fabricate or guess live cricket scores without a connection to the server.
        </p>

        {view && (
          <div className="mt-5 rounded-xl border border-line bg-[#fafcfb] p-3.5 text-center">
            <p className="mb-2 text-[0.64rem] font-extrabold uppercase tracking-[0.08em] text-muted">
              Last Synced Score
            </p>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="flex flex-col items-center gap-1">
                <TeamBadge name={view.detail.teamA} size="sm" />
                <span className="text-xs font-extrabold text-ink">{teamShort(view.detail.teamA)}</span>
              </div>
              <span className="text-[0.65rem] font-black uppercase tracking-[0.08em] text-muted">vs</span>
              <div className="flex flex-col items-center gap-1">
                <TeamBadge name={view.detail.teamB} size="sm" />
                <span className="text-xs font-extrabold text-ink">{teamShort(view.detail.teamB)}</span>
              </div>
            </div>
            {lastBall && (
              <p className="mt-2.5 text-sm font-black tabular-nums text-brand-dark">
                {teamShort(lastBall.battingTeam)} {lastBall.score.runs}/{lastBall.score.wickets}{' '}
                <span className="text-xs font-semibold text-muted">
                  ({lastBall.score.overs} ov)
                </span>
              </p>
            )}
          </div>
        )}

        <div className="mt-4 rounded-xl border border-[#d4ebe1] bg-[#f4fbf8] px-3.5 py-2.5 text-left text-[0.78rem] leading-relaxed text-[#164e3d]">
          <strong>Zero missed balls:</strong> The instant your connection returns, Krikbuzz reconnects automatically and replays every missed delivery in order using sequence numbers.
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
          >
            <RefreshCw size={14} aria-hidden="true" />
            Try again
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-line-strong bg-white px-5 text-sm font-bold text-ink transition-colors hover:bg-[#f4f6f5]"
          >
            View cached match
          </button>
        </div>
      </main>
    </div>
  );
}
