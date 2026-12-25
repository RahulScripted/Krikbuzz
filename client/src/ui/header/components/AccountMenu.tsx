import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Settings } from 'lucide-react';
import { useMeQuery } from '@/hooks/useQueries';
import { ApiError, api } from '@/lib/api';
import { clearSession, setUser } from '@/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { SettingsDialog } from './SettingsDialog';

const userBtn =
  'min-h-[34px] whitespace-nowrap rounded-full border border-white/75 px-3 py-1.5 text-[0.8rem] font-bold text-white transition-colors hover:bg-white/15';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** The account corner of the header. Fans get a profile menu; guests get Log in. */
export function AccountMenu() {
  const logoutDialog = useRef<HTMLDialogElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const token = useAppSelector((s) => s.auth.token);
  const user = useAppSelector((s) => s.auth.user);

  const meQuery = useMeQuery(token, !user);

  useEffect(() => {
    if (meQuery.data?.user) dispatch(setUser(meQuery.data.user));
  }, [meQuery.data, dispatch]);

  useEffect(() => {
    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      dispatch(clearSession());
    }
  }, [meQuery.error, dispatch]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  if (user) {
    return (
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/75 py-1 pl-1 pr-2 text-white transition-colors hover:bg-white/15"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`Profile menu for ${user.name}`}
          onClick={() => setMenuOpen((value) => !value)}
        >
          <span className="grid size-6 place-items-center rounded-full bg-white/25 text-[0.66rem] font-extrabold" aria-hidden="true">
            {initials(user.name)}
          </span>
          <span className="hidden max-w-[110px] truncate text-[0.82rem] font-bold sm:inline" title={user.email}>
            {user.name}
          </span>
          <ChevronDown size={14} aria-hidden="true" className={`transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Account menu"
            className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-white text-ink shadow-[0_16px_40px_rgba(16,24,40,0.2)]"
          >
            <div className="border-b border-line px-3.5 py-3">
              <p className="truncate text-[0.86rem] font-extrabold text-ink">{user.name}</p>
              <p className="truncate text-[0.74rem] text-muted">{user.email}</p>
            </div>
            <div className="p-1.5">
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[0.84rem] font-semibold text-ink hover:bg-[#f3f6f5]"
                onClick={() => {
                  setMenuOpen(false);
                  setSettingsOpen(true);
                }}
              >
                <Settings size={16} aria-hidden="true" /> Settings
              </button>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[0.84rem] font-semibold text-danger hover:bg-[#fff4f3]"
                onClick={() => {
                  setMenuOpen(false);
                  logoutDialog.current?.showModal();
                }}
              >
                <LogOut size={16} aria-hidden="true" /> Log out
              </button>
            </div>
          </div>
        )}

        <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />

        <dialog
          ref={logoutDialog}
          className="player-dialog m-auto w-[calc(100vw-2rem)] max-w-[400px] rounded-xl border border-line bg-white p-4 text-ink shadow-[0_20px_60px_rgba(0,0,0,0.3)] sm:p-5"
          aria-labelledby="logout-title"
          onClick={(event) => {
            if (event.target === logoutDialog.current) logoutDialog.current?.close();
          }}
        >
          <h2 id="logout-title" className="text-lg font-extrabold">Log out of Krikbuzz?</h2>
          <p className="mt-2 text-sm text-muted">You can sign back in any time to rejoin the match.</p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="min-h-10 w-full rounded-lg border border-line-strong px-4 text-sm font-bold text-ink transition-colors hover:bg-[#f3f6f5] sm:w-auto"
              onClick={() => logoutDialog.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="min-h-10 w-full rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-dark sm:w-auto"
              onClick={() => {
                logoutDialog.current?.close();
                if (token) void api.logout(token).catch(() => undefined);
                dispatch(clearSession());
                navigate('/');
              }}
            >
              Log out
            </button>
          </div>
        </dialog>
      </div>
    );
  }

  return (
    <button type="button" className={userBtn} onClick={() => navigate('/login', { state: { from: `${location.pathname}${location.search}${location.hash}` } })}>
      Log in
    </button>
  );
}
