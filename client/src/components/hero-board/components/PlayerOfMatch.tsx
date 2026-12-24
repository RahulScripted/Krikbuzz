import { Award } from 'lucide-react';
import type { PlayerOfMatch as PotmData } from '@/lib/stats';

export function PlayerOfMatch({ potm }: { potm: PotmData }) {
  return (
    <div className="flex items-center gap-3 rounded-[10px] border border-line bg-white px-4 py-3 text-ink shadow-card sm:px-5">
      <div
        className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700"
        aria-hidden="true"
      >
        <Award size={22} />
      </div>
      <div className="flex flex-col gap-px">
        <span className="text-[0.66rem] font-extrabold tracking-[0.06em] text-muted">PLAYER OF THE MATCH</span>
        <strong className="text-[0.95rem]">{potm.name}</strong>
        <span className="text-[0.8rem] text-muted">{potm.team} • {potm.summary}</span>
      </div>
    </div>
  );
}
