import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, Mail, ShieldCheck, UserRound, X } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { setSession } from '@/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

const field = 'flex flex-col gap-1.5 text-[0.82rem] font-semibold';
const input =
  'rounded-md border border-line-strong bg-white px-2.5 py-2 text-[0.88rem] font-normal text-ink placeholder:text-[#9aa3a0] focus:border-brand focus:outline-none disabled:bg-[#f6f8f7]';
const errSlot = 'relative block min-h-4';
const errText = 'absolute left-0 top-0 text-[0.75rem] font-semibold leading-4 text-danger';
const okText = 'text-[0.78rem] font-semibold text-brand-dark';

interface Props {
  open: boolean;
  onClose: () => void;
}

/** Profile settings: display name, email and password. Details update in place. */
export function SettingsDialog({ open, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);
  const user = useAppSelector((s) => s.auth.user);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [profileDone, setProfileDone] = useState(false);
  const [passwordDone, setPasswordDone] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
    setProfileError(null);
    setPasswordError(null);
    setProfileDone(false);
    setPasswordDone(false);
  }, [open, user?.name, user?.email]);

  const profile = useMutation({
    mutationFn: (body: { name: string; email: string }) => api.updateProfile(token!, body),
    onSuccess: (session) => {
      dispatch(setSession(session));
      setProfileDone(true);
      setProfileError(null);
    },
    onError: (error: Error) => {
      setProfileDone(false);
      setProfileError(error.message);
    },
  });

  const password = useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) => api.changePassword(token!, body),
    onSuccess: () => {
      setPasswordDone(true);
      setPasswordError(null);
      setCurrentPassword('');
      setNewPassword('');
    },
    onError: (error: Error) => {
      setPasswordDone(false);
      setPasswordError(error.message);
    },
  });

  const saveProfile = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileDone(false);
    setProfileError(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    if (cleanName.length < 2) {
      setProfileError('Use 2–50 letters for your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setProfileError('Enter a valid email address.');
      return;
    }
    profile.mutate({ name: cleanName, email: cleanEmail });
  };

  const savePassword = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordDone(false);
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError('The new password needs at least 8 characters.');
      return;
    }
    password.mutate({ currentPassword, newPassword });
  };

  return (
    <dialog
      ref={dialog}
      className="m-auto w-[min(94vw,480px)] rounded-xl border border-line bg-white p-0 text-ink shadow-[0_20px_60px_rgba(0,0,0,0.3)]"
      aria-labelledby="settings-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
    >
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 id="settings-title" className="text-lg font-extrabold">Settings</h2>
          <p className="mt-0.5 text-[0.8rem] text-muted">Change your profile or your password.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid size-9 place-items-center rounded-lg text-muted hover:bg-[#f3f6f5] hover:text-ink"
          aria-label="Close settings"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[70vh] overflow-y-auto px-5 py-4">
        <section aria-labelledby="profile-settings-title">
          <h3 id="profile-settings-title" className="inline-flex items-center gap-1.5 text-[0.92rem] font-extrabold text-ink">
            <UserRound size={16} aria-hidden="true" /> Profile
          </h3>
          <form className="mt-3 flex flex-col gap-2" onSubmit={saveProfile} noValidate>
            <label className={field}>
              Full name
              <input
                className={input}
                type="text"
                value={name}
                maxLength={50}
                autoComplete="name"
                onChange={(e) => setName(e.target.value)}
                disabled={profile.isPending}
              />
            </label>
            <label className={field}>
              Email address
              <input
                className={input}
                type="email"
                value={email}
                maxLength={200}
                autoComplete="email"
                onChange={(e) => setEmail(e.target.value)}
                disabled={profile.isPending}
              />
            </label>
            <span className={errSlot} aria-live="polite">
              {profileError && <small className={errText}>{profileError}</small>}
              {profileDone && <small className={okText}><Mail size={12} className="mr-1 inline" aria-hidden="true" />Profile saved.</small>}
            </span>
            <button
              type="submit"
              disabled={profile.isPending}
              className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg bg-brand px-4 text-[0.84rem] font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
            >
              {profile.isPending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              Save changes
            </button>
          </form>
        </section>

        <section className="mt-5 border-t border-line pt-4" aria-labelledby="password-settings-title">
          <h3 id="password-settings-title" className="inline-flex items-center gap-1.5 text-[0.92rem] font-extrabold text-ink">
            <ShieldCheck size={16} aria-hidden="true" /> Password
          </h3>
          <form className="mt-3 flex flex-col gap-2" onSubmit={savePassword} noValidate>
            <label className={field}>
              Current password
              <input
                className={input}
                type="password"
                value={currentPassword}
                autoComplete="current-password"
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={password.isPending}
              />
            </label>
            <label className={field}>
              New password
              <input
                className={input}
                type="password"
                value={newPassword}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={password.isPending}
              />
            </label>
            <span className={errSlot} aria-live="polite">
              {passwordError && <small className={errText}>{passwordError}</small>}
              {passwordDone && <small className={okText}>Password updated.</small>}
            </span>
            <button
              type="submit"
              disabled={password.isPending || !currentPassword || !newPassword}
              className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-brand bg-white px-4 text-[0.84rem] font-bold text-brand transition-colors hover:bg-brand-soft disabled:opacity-60"
            >
              {password.isPending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              Update password
            </button>
          </form>
        </section>
      </div>
    </dialog>
  );
}
