import { useEffect } from 'react';
import { Trophy, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearBanner } from '@/store/matchSlice';

const TONES: Record<string, string> = {
  four: 'bg-brand',
  six: 'bg-[linear-gradient(135deg,#d97706,#ea580c)]',
  wicket: 'bg-danger',
  win: 'border-2 border-gold bg-gray-900',
};

export function CelebrationBanner() {
  const dispatch = useAppDispatch();
  const banner = useAppSelector((s) => s.match.banner);
  const tab = useAppSelector((s) => s.match.tab);

  useEffect(() => {
    if (!banner) return;
    const ms = banner.tone === 'win' ? 12_000 : 3_200;
    const timer = setTimeout(() => dispatch(clearBanner(banner.id)), ms);
    return () => clearTimeout(timer);
  }, [banner, dispatch]);

  // The chat has its own reactions; a floating toast would cover them.
  if (!banner || tab === 'chat') return null;

  const moment = banner.tone === 'four' ? '4' : banner.tone === 'six' ? '6' : banner.tone === 'wicket' ? 'W' : null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[90] flex justify-center px-3">
    <div
      className={`pointer-events-auto flex w-full max-w-[420px] animate-rise-up items-center gap-3 rounded-[10px] px-3.5 py-3 text-white shadow-[0_14px_40px_rgba(0,0,0,0.28)] ${TONES[banner.tone]}`}
      role="alert"
      aria-live="assertive"
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/20" aria-hidden="true">
        {moment ? <span className="text-[1.15rem] font-black leading-none">{moment}</span> : <Trophy size={20} />}
      </div>
      <div className="flex flex-1 flex-col">
        <strong className="text-[0.96rem] tracking-[0.03em]">{banner.title}</strong>
        <span className="text-[0.78rem] opacity-90">{banner.subtitle}</span>
      </div>
      <button
        type="button"
        className="border-0 bg-transparent p-1 text-white opacity-80 transition-opacity hover:opacity-100"
        aria-label="Dismiss celebration"
        onClick={() => dispatch(clearBanner(banner.id))}
      >
        <X size={16} />
      </button>
    </div>
    </div>
  );
}
