import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface Props {
  email: string;
  password: string;
  authError: string | null;
  loggingIn: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
}

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/** Encrypted Admin Console sign-in screen (autocomplete disabled per VAPT). */
export function AdminLogin({
  email,
  password,
  authError,
  loggingIn,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
      setLocalError('Enter a valid admin email address.');
      return;
    }
    if (!password || password.length > 200) {
      setLocalError('Enter your password.');
      return;
    }
    setLocalError(null);
    onSubmit(e);
  };

  const error = localError ?? authError;

  return (
    <div className="grid min-h-screen place-items-center bg-[#f4f7f5] p-4">
      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        noValidate
        className="w-full max-w-sm rounded-2xl border border-[#e3e9e5] bg-white p-6 shadow-sm"
      >
        <div className="mb-5 flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-[#009270] font-black text-white">K</span>
          <div>
            <h1 className="text-lg font-extrabold text-[#131a15]">Krikbuzz Admin</h1>
            <p className="text-xs text-[#647068]">Admin Console</p>
          </div>
        </div>
        {error && (
          <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {error}
          </p>
        )}
        <label className="mb-3 block text-xs font-bold text-[#131a15]">
          Admin Email
          <input
            type="email"
            required
            maxLength={254}
            autoComplete="off"
            value={email}
            onChange={(e) => {
              setLocalError(null);
              onEmailChange(e.target.value);
            }}
            className="mt-1 h-10 w-full rounded-lg border border-[#d6ddd8] px-3 text-sm font-normal focus:border-[#009270] focus:outline-none"
            placeholder="admin@krikbuzz.live"
          />
        </label>
        <label className="mb-4 block text-xs font-bold text-[#131a15]">
          Password
          <div className="relative mt-1">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              maxLength={200}
              autoComplete="off"
              value={password}
              onChange={(e) => {
                setLocalError(null);
                onPasswordChange(e.target.value);
              }}
              className="h-10 w-full rounded-lg border border-[#d6ddd8] pl-3 pr-10 text-sm font-normal focus:border-[#009270] focus:outline-none"
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center rounded-r-lg text-[#647068] transition-colors hover:text-[#131a15]"
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </label>
        <button
          type="submit"
          disabled={loggingIn}
          className="h-10 w-full rounded-lg bg-[#009270] text-sm font-bold text-white transition-colors hover:bg-[#007358] disabled:opacity-60"
        >
          {loggingIn ? 'Signing in…' : 'Sign in to Admin'}
        </button>
      </form>
    </div>
  );
}
