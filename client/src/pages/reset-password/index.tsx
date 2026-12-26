import { useEffect, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Circle, Mail, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import CodeSlots from '@/components/code-slots';
import { ApiError, api } from '@/lib/api';
import { useAppSelector } from '@/store/hooks';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const isLoggedIn = useAppSelector((s) => Boolean(s.auth.token));
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpStatus, setOtpStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [resendIn, setResendIn] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const strengthRules = [
    { label: '8+ characters', ok: newPassword.length >= 8 },
    { label: 'Uppercase letter', ok: /[A-Z]/.test(newPassword) },
    { label: 'Lowercase letter', ok: /[a-z]/.test(newPassword) },
    { label: 'A number', ok: /\d/.test(newPassword) },
    { label: 'A symbol', ok: /[^A-Za-z0-9]/.test(newPassword) },
  ];
  const passedCount = strengthRules.filter((r) => r.ok).length;
  const confirmMatches = confirmPassword.length > 0 && newPassword === confirmPassword;
  const canSubmitReset = /^\d{6}$/.test(otp) && passedCount === 5 && confirmMatches && !busy;

  const sendOtp = async (e?: FormEvent) => {
    e?.preventDefault();
    setToast(null);
    const cleaned = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleaned)) {
      setToast({ tone: 'err', text: 'Please enter a valid email address.' });
      return;
    }
    setBusy(true);
    try {
      const res = await api.forgotPassword(cleaned);
      setEmail(cleaned);
      setStep('otp');
      setResendIn(60);
      setToast({ tone: 'ok', text: res.message });
    } catch (err) {
      setToast({ tone: 'err', text: err instanceof ApiError ? err.message : 'Could not send OTP.' });
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (e: FormEvent) => {
    e.preventDefault();
    setToast(null);
    if (!/^\d{6}$/.test(otp.trim())) {
      setOtpStatus('error');
      setToast({ tone: 'err', text: 'Enter the 6-digit verification code.' });
      return;
    }
    if (passedCount < 5 || !confirmMatches) {
      setToast({ tone: 'err', text: 'Please meet all password requirements and confirm your password.' });
      return;
    }
    setBusy(true);
    try {
      const res = await api.resetPassword({ email, otp: otp.trim(), newPassword });
      setOtpStatus('success');
      setNewPassword('');
      setConfirmPassword('');
      setShowNew(false);
      setShowConfirm(false);
      setToast({ tone: 'ok', text: res.message });
      setTimeout(() => navigate(isLoggedIn ? '/' : '/login'), 1600);
    } catch (err) {
      setOtpStatus('error');
      setToast({ tone: 'err', text: err instanceof ApiError ? err.message : 'Invalid or expired code.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-[440px] flex-1 items-center px-3 py-8">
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
            onClick={() => setToast(null)}
            className="shrink-0 cursor-pointer opacity-70 hover:opacity-100"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      <section className="w-full rounded-2xl border border-line bg-white p-6 shadow-card sm:p-7">
        {!isLoggedIn && (
          <Link to="/login" className="mb-4 inline-block text-xs font-bold text-brand-dark hover:underline">
            Back to sign in
          </Link>
        )}

        {step === 'email' ? (
          <>
            <div className="mb-5 flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-dark">
                <Mail size={20} aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-ink">Forgot password</h1>
                <p className="text-xs text-muted">Enter your email address to receive a 6-digit code.</p>
              </div>
            </div>

            <form onSubmit={sendOtp} className="flex flex-col gap-4" noValidate>
              <div>
                <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-bold text-ink">
                  Email address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/25"
                />
              </div>
              <button
                type="submit"
                disabled={busy || !EMAIL_RE.test(email.trim())}
                className="w-full cursor-pointer rounded-xl bg-brand py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-[#dfe7e3] disabled:text-muted"
              >
                {busy ? 'Sending code…' : 'Send code'}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-ink">Reset your password</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              We sent a 6-digit code to <strong className="font-bold text-ink">{email}</strong>.{' '}
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setOtp('');
                  setOtpStatus('idle');
                }}
                className="cursor-pointer font-bold text-brand-dark underline underline-offset-2 hover:text-brand"
              >
                Change
              </button>
            </p>

            <form onSubmit={submitReset} className="mt-5 flex flex-col gap-4" noValidate>
              <div>
                <span className="mb-1.5 block text-xs font-bold text-ink">Verification code</span>
                <CodeSlots
                  length={6}
                  value={otp}
                  status={otpStatus}
                  autoFocus
                  onChange={(code) => {
                    setOtp(code);
                    if (otpStatus === 'error') setOtpStatus('idle');
                  }}
                  ariaLabel="6-digit verification code"
                  accentColor="#009270"
                  inkColor="#172321"
                  slotColor="#eef6f2"
                  digitColor="#172321"
                  dangerColor="#dc2626"
                  slotSize={46}
                  gap={8}
                  radius={12}
                />
                <p className="mt-2 text-xs text-muted">
                  Didn&apos;t get it?{' '}
                  {resendIn > 0 ? (
                    <span className="tabular-nums font-semibold">
                      Expires / Resend in {Math.floor(resendIn / 60)}:{String(resendIn % 60).padStart(2, '0')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendOtp()}
                      className="cursor-pointer font-bold text-brand-dark underline underline-offset-2 hover:text-brand"
                    >
                      Resend code
                    </button>
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="reset-new-pw" className="mb-1.5 block text-xs font-bold text-ink">
                  New password
                </label>
                <div className="relative">
                  <input
                    id="reset-new-pw"
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    placeholder="Enter new password"
                    className="w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 pr-16 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute inset-y-0 right-3 cursor-pointer text-xs font-bold text-brand-dark hover:text-brand"
                  >
                    {showNew ? 'Hide' : 'Show'}
                  </button>
                </div>

                {/* 5-segment horizontal strength bar */}
                <div className="mt-2.5 grid grid-cols-5 gap-1.5" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <span
                      key={idx}
                      className={`h-1 rounded-full transition-colors duration-200 ${
                        idx < passedCount ? 'bg-brand' : 'bg-[#e3e8e5]'
                      }`}
                    />
                  ))}
                </div>

                {/* Always-visible 2-column checklist (zero layout shift) */}
                <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {strengthRules.map((rule) => (
                    <li
                      key={rule.label}
                      className={`flex items-center gap-1.5 text-xs font-medium ${
                        rule.ok ? 'text-brand-dark' : 'text-muted'
                      }`}
                    >
                      {rule.ok ? (
                        <Check size={13} className="shrink-0 text-brand" strokeWidth={2.5} aria-hidden="true" />
                      ) : (
                        <Circle size={12} className="shrink-0 text-[#9aa5a0]" aria-hidden="true" />
                      )}
                      <span>{rule.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <label htmlFor="reset-confirm-pw" className="mb-1.5 block text-xs font-bold text-ink">
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="reset-confirm-pw"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    placeholder="Type it again"
                    className="w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 pr-16 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute inset-y-0 right-3 cursor-pointer text-xs font-bold text-brand-dark hover:text-brand"
                  >
                    {showConfirm ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={!canSubmitReset}
                className="mt-1 w-full cursor-pointer rounded-xl bg-brand py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-[#dfe7e3] disabled:text-muted"
              >
                {busy ? 'Resetting…' : 'Reset password'}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
