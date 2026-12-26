import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Eye, EyeOff, Loader2, ShieldCheck, X } from 'lucide-react';
import { useLoginMutation, useSignupMutation } from '@/hooks/useQueries';
import { api } from '@/lib/api';
import { CaptchaCanvas, generateCaptchaCode } from '@/ui/captcha';
import { CricketError } from '@/ui/cricket-error';

type Mode = 'login' | 'signup';
type FieldErrors = { name?: string; email?: string; password?: string; captcha?: string };

const validateStrongPassword = (pw: string) =>
  pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw) && /[^A-Za-z0-9]/.test(pw);

const label = 'flex flex-col gap-1.5 text-[0.82rem] font-semibold';
const input =
  'rounded-md border border-line-strong bg-white p-2.5 text-[0.9rem] font-normal text-ink placeholder:text-[#9aa3a0] focus:border-brand focus:outline-none disabled:bg-[#f6f8f7]';
const linkBtn = 'cursor-pointer border-0 bg-transparent p-0 text-[0.82rem] font-bold text-brand hover:underline';

/** Split-screen sign-in page. One form for log in and account creation. */
export function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const loginMutation = useLoginMutation();
  const signupMutation = useSignupMutation();

  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [fields, setFields] = useState({ name: '', email: '', password: '' });
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [captcha, setCaptcha] = useState(() => generateCaptchaCode());
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [pendingAdminToken, setPendingAdminToken] = useState<string | null>(null);
  const [birthday, setBirthday] = useState('');
  const [dobDay, setDobDay] = useState('');
  const [dobMonth, setDobMonth] = useState('');
  const [dobYear, setDobYear] = useState('');
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [verifyingDob, setVerifyingDob] = useState(false);

  const signup = mode === 'signup';
  const active = signup ? signupMutation : loginMutation;
  const busy = active.isPending;
  const failure = active.error instanceof Error ? active.error.message : null;

  const resetForm = () => {
    setErrors({});
    setFields({ name: '', email: '', password: '' });
    setPasswordVisible(false);
    setCaptcha(generateCaptchaCode());
    setCaptchaAnswer('');
  };

  useEffect(() => {
    const requested: Mode = params.get('mode') === 'signup' ? 'signup' : 'login';
    setMode(requested);
    resetForm();
    loginMutation.reset();
    signupMutation.reset();
  }, [params]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setErrors((previous) => ({
        ...previous,
        name: signup && fields.name && !/^[\p{L}\p{M}\p{N} .'-]{2,50}$/u.test(fields.name.trim())
          ? 'Use 2–50 letters, numbers, spaces, apostrophes, periods, or hyphens.'
          : undefined,
        email: fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())
          ? 'Enter a valid email address.'
          : undefined,
        password: signup && fields.password && !validateStrongPassword(fields.password)
          ? 'Use 8+ chars with uppercase, lowercase, number, and special character.'
          : undefined,
      }));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [fields, signup]);

  const switchMode = (next: Mode) => {
    setMode(next);
    resetForm();
    loginMutation.reset();
    signupMutation.reset();
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = fields.name.trim();
    const email = fields.email.trim();
    const password = fields.password;

    const next: FieldErrors = {};
    if (signup && !/^[\p{L}\p{M}\p{N} .'-]{2,50}$/u.test(name)) {
      next.name = 'Use 2–50 letters, numbers, spaces, apostrophes, periods, or hyphens.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email address.';
    if (signup && !validateStrongPassword(password)) next.password = 'Use 8+ chars with uppercase, lowercase, number, and special character.';
    if (!signup && !password) next.password = 'Enter your password.';
    if (captchaAnswer.trim().toLowerCase() !== captcha.toLowerCase()) {
      next.captcha = 'Enter the characters shown in the image.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) {
      if (next.captcha) {
        setCaptcha(generateCaptchaCode());
        setCaptchaAnswer('');
      }
      return;
    }

    try {
      const session = signup
        ? await signupMutation.mutateAsync({ name, email, password })
        : await loginMutation.mutateAsync({ email, password });
      if (session.user.role === 'admin') {
        setPendingAdminToken(session.token);
        setBirthday('');
        setDobDay('');
        setDobMonth('');
        setDobYear('');
        setSecurityError(null);
        return;
      }
      navigate('/');
    } catch {
      resetForm();
    }
  };

  const verifyBirthday = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!pendingAdminToken || !birthday.trim()) {
      setSecurityError('Please enter your birthday date.');
      return;
    }
    setVerifyingDob(true);
    setSecurityError(null);
    try {
      await api.verifyAdminBirthday(pendingAdminToken, birthday.trim());
      const adminUrl = (import.meta.env.VITE_ADMIN_URL as string | undefined) || 'http://localhost:5174';
      window.location.href = `${adminUrl}?token=${encodeURIComponent(pendingAdminToken)}`;
    } catch (err) {
      setSecurityError(err instanceof Error ? err.message : 'Incorrect birthday date. Please try again.');
    } finally {
      setVerifyingDob(false);
    }
  };

  if (pendingAdminToken) {
    return (
      <div className="mx-auto flex w-full max-w-[1180px] flex-1 px-3 py-4">
        <div className="grid w-full overflow-hidden rounded-xl border border-line bg-white md:grid-cols-2">
          <div className="flex items-center justify-center p-5 sm:p-8">
            <form onSubmit={verifyBirthday} className="flex w-full max-w-[380px] animate-fade-up flex-col gap-4">
              <p className="text-[1.25rem] font-extrabold tracking-[-0.03em] text-brand">
                krik<span className="text-ink">buzz</span>
              </p>
              <div>
                <h1 className="text-[1.35rem] font-extrabold tracking-tight text-ink">Security verification</h1>
                <p className="mt-1 text-[0.84rem] text-muted">
                  Answer your security question before entering the admin dashboard.
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[0.82rem] font-semibold text-ink">What is your birthday date?</span>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    aria-label="Birth day"
                    value={dobDay}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDobDay(next);
                      setBirthday(next && dobMonth && dobYear ? `${dobYear}-${dobMonth}-${next}` : '');
                      setSecurityError(null);
                    }}
                    disabled={verifyingDob}
                    required
                    className={`${input} cursor-pointer px-2.5 text-[0.85rem]`}
                  >
                    <option value="">Day</option>
                    {Array.from({ length: 31 }, (_, i) => {
                      const v = String(i + 1).padStart(2, '0');
                      return <option key={v} value={v}>{v}</option>;
                    })}
                  </select>
                  <select
                    aria-label="Birth month"
                    value={dobMonth}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDobMonth(next);
                      setBirthday(dobDay && next && dobYear ? `${dobYear}-${next}-${dobDay}` : '');
                      setSecurityError(null);
                    }}
                    disabled={verifyingDob}
                    required
                    className={`${input} cursor-pointer px-2.5 text-[0.85rem]`}
                  >
                    <option value="">Month</option>
                    {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, i) => {
                      const v = String(i + 1).padStart(2, '0');
                      return <option key={v} value={v}>{m}</option>;
                    })}
                  </select>
                  <select
                    aria-label="Birth year"
                    value={dobYear}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDobYear(next);
                      setBirthday(dobDay && dobMonth && next ? `${next}-${dobMonth}-${dobDay}` : '');
                      setSecurityError(null);
                    }}
                    disabled={verifyingDob}
                    required
                    className={`${input} cursor-pointer px-2.5 text-[0.85rem]`}
                  >
                    <option value="">Year</option>
                    {Array.from({ length: 77 }, (_, i) => {
                      const y = String(2026 - i);
                      return <option key={y} value={y}>{y}</option>;
                    })}
                  </select>
                </div>
              </div>
              {securityError && (
                <p className="rounded-md border border-danger/25 bg-red-50 px-3 py-2 text-[0.8rem] font-semibold text-danger" role="alert">
                  {securityError}
                </p>
              )}
              <button
                type="submit"
                disabled={verifyingDob}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-md border border-brand bg-brand px-4 text-[0.88rem] font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
              >
                {verifyingDob && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {verifyingDob ? 'Verifying…' : 'Verify & Continue'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingAdminToken(null);
                  setBirthday('');
                  setSecurityError(null);
                  resetForm();
                }}
                className={`${linkBtn} self-center`}
              >
                Back to login
              </button>
            </form>
          </div>
          <div className="relative hidden md:block">
            <img
              src="/login-stadium.jpg"
              alt="A cricket stadium under floodlights in the evening."
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-black/5 to-transparent" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-1 px-3 py-4">
      <div className="grid w-full overflow-hidden rounded-xl border border-line bg-white md:grid-cols-2">
        {/* Form panel */}
        <div className="flex items-center justify-center p-5 sm:p-7">
          <div className="flex w-full max-w-[380px] animate-fade-up flex-col gap-3.5">
            <p className="text-[1.25rem] font-extrabold tracking-[-0.03em] text-brand">
              krik<span className="text-ink">buzz</span>
            </p>

            <div>
              <h1 className="text-[1.4rem] font-extrabold tracking-tight text-ink">
                {signup ? 'Create your account' : 'Welcome back!'}
              </h1>
              <p className="mt-0.5 text-[0.84rem] text-muted">
                {signup
                  ? 'Sign up with your email address to join the match chat.'
                  : 'Sign in by entering the information below.'}
              </p>
            </div>

            <form className="flex flex-col gap-2.5" onSubmit={submit} noValidate>
              {signup && (
                <label className={label}>
                  Full name
                  <input
                    className={input}
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    maxLength={50}
                    pattern="[\p{L}\p{M}\p{N} .'-]{2,50}"
                    value={fields.name}
                    onChange={(e) => setFields((current) => ({ ...current, name: e.target.value }))}
                    disabled={busy}
                    aria-invalid={Boolean(errors.name)}
                  />
                  <span className="relative block min-h-4" aria-live="polite">
                    {errors.name && <small className="absolute left-0 top-0 text-[0.75rem] font-semibold leading-4 text-danger">{errors.name}</small>}
                  </span>
                </label>
              )}

              <label className={label}>
                Email Address
                <input
                  className={input}
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="email@example.com"
                  value={fields.email}
                  onChange={(e) => setFields((current) => ({ ...current, email: e.target.value }))}
                  disabled={busy}
                  aria-invalid={Boolean(errors.email)}
                />
                <span className="relative block min-h-4" aria-live="polite">
                  {errors.email && <small className="absolute left-0 top-0 text-[0.75rem] font-semibold leading-4 text-danger">{errors.email}</small>}
                </span>
              </label>

              <label className={label}>
                <span className="flex items-center justify-between gap-2">
                  <span>Password</span>
                  {!signup && (
                    <Link to="/reset-password" className="text-[0.74rem] font-bold text-brand-dark hover:underline">
                      Forgot password?
                    </Link>
                  )}
                </span>
                <div className="relative">
                  <input
                    className={`${input} w-full pr-11`}
                    name="password"
                    type={passwordVisible ? 'text' : 'password'}
                    autoComplete={signup ? 'new-password' : 'current-password'}
                    placeholder="••••••••••••"
                    value={fields.password}
                    onChange={(e) => setFields((current) => ({ ...current, password: e.target.value }))}
                    disabled={busy}
                    aria-invalid={Boolean(errors.password)}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-2 inline-flex w-8 items-center justify-center text-muted transition-colors hover:text-brand-dark"
                    onClick={() => setPasswordVisible((visible) => !visible)}
                    aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                    aria-pressed={passwordVisible}
                    disabled={busy}
                  >
                    {passwordVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                <span className="relative block min-h-4" aria-live="polite">
                  {errors.password ? (
                    <small className="block text-[0.75rem] font-semibold leading-4 text-danger">{errors.password}</small>
                  ) : null}
                </span>
                {signup && (
                  <ul className="mt-1 grid grid-cols-1 gap-1 rounded-lg border border-line bg-[#f7faf8] p-2.5 sm:grid-cols-2">
                    {[
                      { label: '8+ characters', ok: fields.password.length >= 8 },
                      { label: 'Uppercase (A-Z)', ok: /[A-Z]/.test(fields.password) },
                      { label: 'Lowercase (a-z)', ok: /[a-z]/.test(fields.password) },
                      { label: 'Number (0-9)', ok: /\d/.test(fields.password) },
                      { label: 'Special character', ok: /[^A-Za-z0-9]/.test(fields.password) },
                    ].map((check) => (
                      <li
                        key={check.label}
                        className={`flex items-center gap-1.5 text-[0.72rem] font-semibold ${check.ok ? 'text-brand-dark' : 'text-muted'}`}
                      >
                        {check.ok ? <Check size={12} aria-hidden="true" /> : <X size={12} className="text-danger/70" aria-hidden="true" />}
                        {check.label}
                      </li>
                    ))}
                  </ul>
                )}
              </label>

              <div className="flex flex-col gap-1.5 rounded-md border border-line-strong bg-[#f7faf9] p-2">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck size={14} className="shrink-0 text-brand" aria-hidden="true" />
                  <span className="text-[0.76rem] font-semibold text-ink">Security check</span>
                </div>
                <CaptchaCanvas
                  code={captcha}
                  disabled={busy}
                  onRefresh={() => {
                    setCaptcha(generateCaptchaCode());
                    setCaptchaAnswer('');
                    setErrors((previous) => ({ ...previous, captcha: undefined }));
                  }}
                />
                <input
                  type="text"
                  value={captchaAnswer}
                  onChange={(e) => {
                    setCaptchaAnswer(e.target.value);
                    setErrors((previous) => ({ ...previous, captcha: undefined }));
                  }}
                  placeholder="Type the characters above"
                  aria-label="Captcha answer"
                  aria-invalid={Boolean(errors.captcha)}
                  autoComplete="off"
                  maxLength={8}
                  disabled={busy}
                  className="h-9 w-full rounded-md border border-line-strong bg-white px-3 text-[0.86rem] font-semibold tracking-wider text-ink placeholder:font-normal placeholder:tracking-normal placeholder:text-[#9aa3a0] focus:border-brand focus:outline-none"
                />
                {errors.captcha && (
                  <small className="text-[0.73rem] font-semibold leading-4 text-danger" aria-live="polite">
                    {errors.captcha}
                  </small>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-[0.82rem] font-normal text-ink">
                  <input
                    type="checkbox"
                    className="size-4 accent-[#009270]"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    disabled={busy}
                  />
                  Remember Me
                </label>
                {!signup && (
                  <a className={`${linkBtn} whitespace-nowrap`} href="mailto:hello@krikbuzz.live?subject=Password%20reset">
                    Forgotten password
                  </a>
                )}
              </div>

              {failure && (
                <CricketError title={signup ? 'We could not finish creating your account' : 'We could not sign you in'}>
                  {failure}
                </CricketError>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-md border border-brand bg-brand px-4 text-[0.88rem] font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {busy ? 'Please wait…' : signup ? 'Create account' : 'Continue'}
              </button>
            </form>

            <p className="whitespace-nowrap text-center text-[0.82rem] text-muted">
              {signup ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button type="button" className={linkBtn} onClick={() => switchMode(signup ? 'login' : 'signup')}>
                {signup ? 'Log in here' : 'Create one here'}
              </button>
              .
            </p>
          </div>
        </div>

        {/* Image panel */}
        <div className="relative hidden md:block">
          <img
            src="/login-stadium.jpg"
            alt="A cricket stadium under floodlights in the evening."
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-black/5 to-transparent" />
          <p className="absolute bottom-5 left-6 max-w-[80%] text-[0.82rem] font-semibold text-white/95 drop-shadow">
            Every ball, every over, live with other fans.
          </p>
        </div>
      </div>
    </div>
  );
}
