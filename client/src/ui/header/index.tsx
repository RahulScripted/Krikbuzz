import { useRef, useState } from 'react';
import { Bell, PartyPopper } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setTab, toggleEffects } from '@/store/matchSlice';
import { AccountMenu } from './components/AccountMenu';
import { BrandMark } from './components/BrandMark';

const NOTIFY_KEY = 'krikbuzz.notify';

export function Header() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const effectsEnabled = useAppSelector((s) => s.match.effectsEnabled);
  const notifyDialog = useRef<HTMLDialogElement>(null);
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [notifyOn, setNotifyOn] = useState(() => {
    if (!supported) return false;
    return Notification.permission === 'granted' && localStorage.getItem(NOTIFY_KEY) !== '0';
  });

  const handleNotifyClick = () => {
    if (!supported) return;
    if (notifyOn) {
      localStorage.setItem(NOTIFY_KEY, '0');
      setNotifyOn(false);
      return;
    }
    if (Notification.permission === 'granted') {
      localStorage.setItem(NOTIFY_KEY, '1');
      setNotifyOn(true);
      return;
    }
    if (Notification.permission === 'denied') {
      setNotifyOn(false);
      return;
    }
    notifyDialog.current?.showModal();
  };

  const confirmNotifyPermission = async () => {
    notifyDialog.current?.close();
    if (!supported) return;
    const perm = await Notification.requestPermission();
    const enabled = perm === 'granted';
    localStorage.setItem(NOTIFY_KEY, enabled ? '1' : '0');
    setNotifyOn(enabled);
  };

  return (
    <header className="sticky top-0 z-40 bg-brand text-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
      <div className="mx-auto flex min-h-[50px] w-full max-w-[1180px] items-center justify-between gap-2 px-3">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark
            onClick={() => {
              navigate('/');
              dispatch(setTab('live'));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border border-white/35 px-2 text-[0.78rem] font-bold transition-colors hover:bg-white/20 sm:px-2.5 ${
              effectsEnabled ? 'bg-white/15' : 'bg-transparent opacity-65'
            }`}
            aria-pressed={effectsEnabled}
            aria-label={effectsEnabled ? 'FX On' : 'FX Off'}
            title={effectsEnabled ? 'Celebration confetti ON' : 'Celebration confetti OFF'}
            onClick={() => dispatch(toggleEffects())}
          >
            <PartyPopper size={15} aria-hidden="true" />
            <span className="hidden sm:inline">{effectsEnabled ? 'FX On' : 'FX Off'}</span>
          </button>

          {supported && (
            <button
              type="button"
              onClick={handleNotifyClick}
              aria-pressed={notifyOn}
              aria-label={notifyOn ? 'Alerts on' : 'Notify me'}
              title={notifyOn ? 'Live alerts ON' : 'Enable live alerts'}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border border-white/35 px-2 text-[0.78rem] font-bold transition-colors hover:bg-white/20 sm:px-2.5 ${
                notifyOn ? 'bg-white text-brand-dark hover:bg-white/90' : 'bg-white/15 text-white'
              }`}
            >
              <Bell size={15} aria-hidden="true" />
              <span className="hidden sm:inline">{notifyOn ? 'Alerts on' : 'Notify me'}</span>
            </button>
          )}

          <AccountMenu />
        </div>
      </div>

      {supported && (
        <dialog
          ref={notifyDialog}
          className="player-dialog m-auto w-[calc(100vw-2rem)] max-w-[380px] rounded-2xl border border-line bg-white p-5 text-ink shadow-[0_24px_60px_rgba(0,0,0,0.28)]"
          aria-labelledby="notify-modal-title"
          onClick={(e) => {
            if (e.target === notifyDialog.current) notifyDialog.current?.close();
          }}
        >
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
              <Bell size={20} />
            </span>
            <div className="min-w-0">
              <h2 id="notify-modal-title" className="text-base font-extrabold text-ink">
                Enable Krikbuzz Live Alerts
              </h2>
              <p className="mt-1 text-[0.82rem] leading-relaxed text-muted">
                Get instant alerts for wickets, sixes, fours, and final results — even when you are in another tab.
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => notifyDialog.current?.close()}
              className="min-h-10 w-full rounded-lg border border-line-strong px-4 text-sm font-bold text-ink transition-colors hover:bg-[#f4f6f5] sm:w-auto"
            >
              Not now
            </button>
            <button
              type="button"
              onClick={() => void confirmNotifyPermission()}
              className="min-h-10 w-full rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-dark sm:w-auto"
            >
              Allow alerts
            </button>
          </div>
        </dialog>
      )}
    </header>
  );
}
