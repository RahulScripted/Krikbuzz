import { useEffect, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Eye, EyeOff, ShieldCheck, User, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api } from '@/lib/api';
import { setSession } from '@/store/authSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

export function SettingsPage() {
  const user = useAppSelector((s) => s.auth.user);
  const token = useAppSelector((s) => s.auth.token);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [profilePassword, setProfilePassword] = useState('');
  const [showProfilePw, setShowProfilePw] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const toast = pwMsg ?? profileMsg;

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setPwMsg(null);
      setProfileMsg(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!token) navigate('/login');
  }, [token, navigate]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
    }
  }, [user?.name, user?.email]);

  if (!user || !token) return null;

  const emailChanged = email.trim().toLowerCase() !== user.email.toLowerCase();

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (emailChanged && !profilePassword.trim()) {
      setProfileMsg({ tone: 'err', text: 'Enter your current password to change your email address.' });
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await api.updateProfile(token, {
        name: name.trim(),
        email: email.trim(),
        ...(emailChanged ? { currentPassword: profilePassword } : {}),
      });
      dispatch(setSession(updated));
      setProfileMsg({ tone: 'ok', text: emailChanged ? 'Profile saved. A confirmation alert was sent to both emails.' : 'Profile saved.' });
    } catch (err) {
      setProfileMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Could not update profile.' });
    } finally {
      setProfilePassword('');
      setShowProfilePw(false);
      setSavingProfile(false);
    }
  };

  const pwChecks = [
    { label: 'At least 8 characters', ok: newPassword.length >= 8 },
    { label: 'One uppercase letter (A-Z)', ok: /[A-Z]/.test(newPassword) },
    { label: 'One lowercase letter (a-z)', ok: /[a-z]/.test(newPassword) },
    { label: 'One number (0-9)', ok: /\d/.test(newPassword) },
    { label: 'One special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(newPassword) },
    { label: 'Matches confirm password', ok: confirmPassword.length > 0 && newPassword === confirmPassword },
  ];
  const allPwChecksPass = pwChecks.every((c) => c.ok);

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (!currentPassword.trim()) {
      setPwMsg({ tone: 'err', text: 'Enter your current password.' });
      return;
    }
    if (!allPwChecksPass) {
      setPwMsg({ tone: 'err', text: 'Please meet all password requirements below.' });
      return;
    }
    if (newPassword === currentPassword) {
      setPwMsg({ tone: 'err', text: 'New password must be different from your current password.' });
      return;
    }
    setSavingPw(true);
    try {
      await api.changePassword(token, { currentPassword, newPassword });
      setPwMsg({ tone: 'ok', text: 'Password updated! A security alert email has been sent to you.' });
    } catch (err) {
      setPwMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Unable to update password. Please check your details and try again.' });
    } finally {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setSavingPw(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[780px] flex-1 px-3 pb-10 pt-4">
      {toast && (
        <div
          role={toast.tone === 'err' ? 'alert' : 'status'}
          aria-live="polite"
          className={`fixed right-4 top-16 z-[90] flex max-w-[min(360px,calc(100vw-32px))] items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-bold shadow-lg ${
            toast.tone === 'ok'
              ? 'border-brand/30 bg-[#ecfdf5] text-brand-dark'
              : 'border-red-200 bg-red-50 text-danger'
          }`}
        >
          {toast.tone === 'ok' ? (
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <X size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          )}
          <span className="flex-1 leading-relaxed">{toast.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => {
              setPwMsg(null);
              setProfileMsg(null);
            }}
            className="shrink-0 cursor-pointer opacity-70 hover:opacity-100"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="mb-4">
        <h1 className="text-xl font-extrabold tracking-[-0.02em] text-ink sm:text-2xl">Account Settings</h1>
        <p className="text-xs font-medium text-muted sm:text-sm">Manage your profile, email, and password.</p>
      </div>

      <div className="flex flex-col gap-4">
        <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
          <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-ink">
            <User size={17} className="text-brand" aria-hidden="true" />
            Profile
          </h2>
          <form onSubmit={saveProfile} className="flex flex-col gap-3.5">
            <div>
              <label htmlFor="settings-name" className="mb-1 block text-xs font-bold text-ink">Full name</label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
              />
            </div>
            <div>
              <label htmlFor="settings-email" className="mb-1 block text-xs font-bold text-ink">Email address</label>
              <input
                id="settings-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
              />
            </div>
            {emailChanged && (
              <div>
                <label htmlFor="settings-profile-pw" className="mb-1 block text-xs font-bold text-ink">
                  Current password (required to change email)
                </label>
                <div className="relative">
                  <input
                    id="settings-profile-pw"
                    type={showProfilePw ? 'text' : 'password'}
                    value={profilePassword}
                    onChange={(e) => setProfilePassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 pr-11 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowProfilePw((v) => !v)}
                    aria-label={showProfilePw ? 'Hide current password' : 'Show current password'}
                    className="absolute inset-y-0 right-2 inline-flex w-8 cursor-pointer items-center justify-center text-muted hover:text-brand-dark"
                  >
                    {showProfilePw ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </div>
              </div>
            )}
            <div>
              <button
                type="submit"
                disabled={savingProfile}
                className="cursor-pointer rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
              >
                {savingProfile ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
          <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-ink">
            <ShieldCheck size={17} className="text-brand" aria-hidden="true" />
            Password
          </h2>
          <form onSubmit={savePassword} className="flex flex-col gap-3.5">
            <div>
              <label htmlFor="settings-cur-pw" className="mb-1 block text-xs font-bold text-ink">Current password</label>
              <div className="relative">
                <input
                  id="settings-cur-pw"
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 pr-11 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  className="absolute inset-y-0 right-2 inline-flex w-8 cursor-pointer items-center justify-center text-muted hover:text-brand-dark"
                >
                  {showCurrent ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="settings-new-pw" className="mb-1 block text-xs font-bold text-ink">New password</label>
                <div className="relative">
                  <input
                    id="settings-new-pw"
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 pr-11 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    className="absolute inset-y-0 right-2 inline-flex w-8 cursor-pointer items-center justify-center text-muted hover:text-brand-dark"
                  >
                    {showNew ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="settings-confirm-pw" className="mb-1 block text-xs font-bold text-ink">Confirm new password</label>
                <div className="relative">
                  <input
                    id="settings-confirm-pw"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 pr-11 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute inset-y-0 right-2 inline-flex w-8 cursor-pointer items-center justify-center text-muted hover:text-brand-dark"
                  >
                    {showConfirm ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </div>
              </div>
            </div>

            <ul className="grid grid-cols-1 gap-1.5 rounded-xl border border-line bg-[#f7faf8] p-3 sm:grid-cols-2">
              {pwChecks.map((check) => (
                <li
                  key={check.label}
                  className={`flex items-center gap-1.5 text-xs font-semibold ${check.ok ? 'text-brand-dark' : 'text-muted'}`}
                >
                  {check.ok ? <Check size={13} aria-hidden="true" /> : <X size={13} className="text-danger/70" aria-hidden="true" />}
                  {check.label}
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
              <button
                type="submit"
                disabled={savingPw}
                className="cursor-pointer whitespace-nowrap rounded-xl bg-brand px-3 py-2.5 text-center text-xs font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 sm:px-5 sm:text-sm"
              >
                {savingPw ? 'Updating…' : 'Update password'}
              </button>
              <Link
                to="/reset-password"
                className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-xl border border-brand bg-transparent px-3 py-2.5 text-center text-xs font-bold text-brand-dark transition-colors hover:bg-brand-soft/40 sm:px-4 sm:text-sm"
              >
                Forgot password?
              </Link>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
