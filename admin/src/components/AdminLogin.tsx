import type { FormEvent } from 'react';

interface Props {
  email: string;
  password: string;
  authError: string | null;
  loggingIn: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
}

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
  return (
    <div className="grid min-h-screen place-items-center bg-[#f4f7f5] p-4">
      <form
        onSubmit={onSubmit}
        autoComplete="off"
        className="w-full max-w-sm rounded-2xl border border-[#e3e9e5] bg-white p-6 shadow-sm"
      >
        <div className="mb-5 flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-[#009270] font-black text-white">K</span>
          <div>
            <h1 className="text-lg font-extrabold text-[#131a15]">Krikbuzz Admin</h1>
            <p className="text-xs text-[#647068]">Admin Console</p>
          </div>
        </div>
        {authError && (
          <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {authError}
          </p>
        )}
        <label className="mb-3 block text-xs font-bold text-[#131a15]">
          Admin Email
          <input
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d6ddd8] px-3 text-sm font-normal focus:border-[#009270] focus:outline-none"
            placeholder="admin@krikbuzz.live"
          />
        </label>
        <label className="mb-4 block text-xs font-bold text-[#131a15]">
          Password
          <input
            type="password"
            required
            autoComplete="off"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-[#d6ddd8] px-3 text-sm font-normal focus:border-[#009270] focus:outline-none"
            placeholder="••••••••"
          />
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
