import { PartyPopper, Radio } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setTab, toggleEffects } from '@/store/matchSlice';
import { AccountMenu } from './components/AccountMenu';
import { BrandMark } from './components/BrandMark';

export function Header() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const effectsEnabled = useAppSelector((s) => s.match.effectsEnabled);

  return (
    <header className="sticky top-0 z-40 bg-brand text-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
      <div className="mx-auto flex min-h-[50px] w-full max-w-[1180px] items-center justify-between gap-2.5 px-3">
        <div className="flex min-w-0 items-center gap-3">
        <BrandMark
          onClick={() => {
            navigate('/');
            dispatch(setTab('live'));
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border border-white/35 px-2.5 py-1.5 text-[0.78rem] font-bold transition-colors hover:bg-white/20 ${
              effectsEnabled ? 'bg-white/12' : 'bg-transparent opacity-60'
            }`}
            aria-pressed={effectsEnabled}
            title={effectsEnabled ? 'Celebration confetti ON' : 'Celebration confetti OFF'}
            onClick={() => dispatch(toggleEffects())}
          >
            <PartyPopper size={16} aria-hidden="true" />
            <span className="hidden sm:inline">{effectsEnabled ? 'FX On' : 'FX Off'}</span>
          </button>

          <span className="hidden items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[0.76rem] font-bold text-brand-dark lg:inline-flex">
            <Radio size={13} aria-hidden="true" />
            Live Match
          </span>

          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
