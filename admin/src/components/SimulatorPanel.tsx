import { Pause, Play, RotateCcw } from 'lucide-react';
import type { AdminOverview } from '../lib/api';

interface Props {
  simulator: AdminOverview['simulator'];
  onAction: (action: 'start' | 'stop' | 'reset') => void;
}

/** Modular Admin Console panel to control the live ball simulator. */
export function SimulatorPanel({ simulator, onAction }: Props) {
  return (
    <div className="max-w-lg rounded-2xl border border-[#e3e9e5] bg-white p-5">
      <h2 className="text-base font-extrabold text-[#131a15]">Match Simulator Control</h2>
      <p className="mt-1 text-sm text-[#647068]">
        Status: <strong>{simulator?.running ? 'Running' : 'Paused'}</strong> · Pace: {simulator?.intervalMs ?? 0} ms
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onAction('start')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#009270] px-4 py-2 text-sm font-bold text-white hover:bg-[#007358]"
        >
          <Play size={15} /> Start
        </button>
        <button
          type="button"
          onClick={() => onAction('stop')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e3e9e5] bg-white px-4 py-2 text-sm font-bold text-[#131a15] hover:bg-[#f4f7f5]"
        >
          <Pause size={15} /> Pause
        </button>
        <button
          type="button"
          onClick={() => onAction('reset')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-100"
        >
          <RotateCcw size={15} /> Reset Match
        </button>
      </div>
    </div>
  );
}
