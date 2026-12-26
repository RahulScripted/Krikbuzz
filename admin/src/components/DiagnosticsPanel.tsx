import { Activity, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { AdminDiagnostics } from '../lib/api';

interface Props {
  diagnostics: AdminDiagnostics | null;
  running: boolean;
  onRun: () => void;
}

/** Modular Admin Console panel for live, read-only system health & security diagnostics. */
export function DiagnosticsPanel({ diagnostics, running, onRun }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e3e9e5] bg-white p-5">
        <div>
          <h2 className="text-base font-extrabold text-[#131a15]">Live System Diagnostics</h2>
          <p className="mt-0.5 text-sm text-[#647068]">
            Runs safe, read-only health checks across DB, Redis, WebSocket hub, AI providers, SMTP, and security keys.
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={onRun}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#009270] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#007358] disabled:opacity-60"
        >
          <Activity size={15} />
          {running ? 'Running checks…' : 'Run All Tests'}
        </button>
      </div>

      {diagnostics && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#e3e9e5] bg-white p-4">
              <p className="text-xs font-bold uppercase text-[#647068]">Total</p>
              <p className="mt-1 text-2xl font-black tabular-nums">{diagnostics.summary.total}</p>
            </div>
            <div className="rounded-xl border border-[#cde8de] bg-[#f4fbf8] p-4">
              <p className="text-xs font-bold uppercase text-[#007358]">Passed</p>
              <p className="mt-1 text-2xl font-black tabular-nums text-[#007358]">{diagnostics.summary.passed}</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-bold uppercase text-amber-800">Warnings</p>
              <p className="mt-1 text-2xl font-black tabular-nums text-amber-700">{diagnostics.summary.warned}</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-xs font-bold uppercase text-red-700">Failed</p>
              <p className="mt-1 text-2xl font-black tabular-nums text-red-700">{diagnostics.summary.failed}</p>
            </div>
          </div>

          <div className="divide-y divide-[#eef2ef] overflow-hidden rounded-2xl border border-[#e3e9e5] bg-white">
            {diagnostics.checks.map((check) => (
              <div key={check.name} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  {check.status === 'pass' ? (
                    <CheckCircle2 size={18} className="shrink-0 text-[#009270]" />
                  ) : (
                    <ShieldAlert size={18} className={`shrink-0 ${check.status === 'fail' ? 'text-red-600' : 'text-amber-500'}`} />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#131a15]">{check.name}</p>
                    <p className="text-xs text-[#647068]">{check.detail}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {check.latencyMs !== undefined && (
                    <span className="text-xs font-semibold tabular-nums text-[#647068]">{check.latencyMs} ms</span>
                  )}
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                      check.status === 'pass'
                        ? 'bg-[#e6f4f0] text-[#007358]'
                        : check.status === 'warn'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {check.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-right text-xs text-[#647068]">
            Last checked: {new Date(diagnostics.checkedAt).toLocaleString()}
          </p>
        </>
      )}
    </div>
  );
}
