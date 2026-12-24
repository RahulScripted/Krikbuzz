import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMeQuery } from '@/hooks/useQueries';
import { ApiError } from '@/lib/api';
import { clearSession, setUser } from '@/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

const userBtn =
  'min-h-[34px] whitespace-nowrap rounded-full border border-white/75 px-3 py-1.5 text-[0.8rem] font-bold text-white transition-colors hover:bg-white/15';

/** The account corner of the header. Log in opens the sign-in page. */
export function AccountMenu() {
  const logoutDialog = useRef<HTMLDialogElement>(null);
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

  if (user) {
    return (
      <div className="flex items-center gap-2">
        <span className="hidden max-w-[110px] truncate text-[0.82rem] font-bold sm:inline" title={user.email}>
          {user.name}
        </span>
        <button
          type="button"
          className={userBtn}
          onClick={() => logoutDialog.current?.showModal()}
        >
          Log out
        </button>
        <dialog
          ref={logoutDialog}
          className="player-dialog m-auto w-[min(92vw,400px)] rounded-xl border border-line bg-white p-5 text-ink shadow-[0_20px_60px_rgba(0,0,0,0.3)]"
          aria-labelledby="logout-title"
          onClick={(event) => {
            if (event.target === logoutDialog.current) logoutDialog.current?.close();
          }}
        >
          <h2 id="logout-title" className="text-lg font-extrabold">Log out of Krikbuzz?</h2>
          <p className="mt-2 text-sm text-muted">You can sign back in any time to rejoin the match.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="min-h-10 rounded-lg border border-line-strong px-4 text-sm font-bold text-ink transition-colors hover:bg-[#f3f6f5]"
              onClick={() => logoutDialog.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="min-h-10 rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
              onClick={() => {
                logoutDialog.current?.close();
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
