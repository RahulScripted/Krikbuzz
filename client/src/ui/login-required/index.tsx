import { ArrowRight, Lock } from 'lucide-react';

interface Props {
  /** Small green word above the heading, e.g. "Predictions". */
  label: string;
  title: string;
  description: string;
  /** Heading of the dark panel. */
  sideHeading: string;
  /** Three things the visitor can do after signing in. */
  examples: string[];
  /** Text of the locked input bar. */
  lockedInputText: string;
  onLogin: () => void;
  onSignup: () => void;
}

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00694E]';

/** Card shown in a signed-in-only tab. It tells a visitor what signing in gives. */
export function LoginRequired({ label, title, description, sideHeading, examples, lockedInputText, onLogin, onSignup }: Props) {
  return (
    <section className="mx-auto w-full max-w-[1120px] p-6" aria-labelledby="login-required-title">
      <div className="grid overflow-hidden rounded-[20px] border border-[#DCE5E2] bg-white md:grid-cols-2">
        {/* Left panel */}
        <div className="flex flex-col justify-center gap-5 p-6 md:p-12">
          <p className="text-[0.8rem] font-bold text-[#00694E]">{label}</p>

          <h2
            id="login-required-title"
            className="max-w-[13ch] text-[2rem] leading-[1.15] font-bold tracking-[-0.02em] text-[#0E1A17] md:text-[2.5rem]"
          >
            {title}
          </h2>

          <p className="max-w-[42ch] text-[1.0625rem] leading-[1.6] text-[#4A5955]">{description}</p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onLogin}
              className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-[#00694E] px-5 text-[0.94rem] font-bold text-white transition-colors hover:bg-[#005540] ${focus}`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={onSignup}
              className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-[#00694E] bg-white px-5 text-[0.94rem] font-bold text-[#00694E] transition-colors hover:bg-[#F4F7F6] ${focus}`}
            >
              Create free account
            </button>
          </div>
        </div>

        {/* Right panel */}
        <div className="flex flex-col justify-center gap-4 bg-[#0B2A22] p-6 text-white md:p-10">
          <p className="text-[0.82rem] font-semibold text-white/80">{sideHeading}</p>

          <ul className="flex flex-col gap-2.5">
            {examples.map((example) => (
              <li key={example}>
                <button
                  type="button"
                  onClick={onLogin}
                  className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#2C5248] bg-[#12382E] px-4 py-3 text-left text-[0.92rem] font-semibold text-white transition-colors hover:border-[#5c8b7c] hover:bg-[#17453a] ${focus}`}
                >
                  <span>{example}</span>
                  <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-white/70" />
                </button>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={onLogin}
            className={`mt-1 flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg bg-white px-4 text-left text-[0.92rem] text-[#4A5955] transition-colors hover:bg-[#eef3f1] ${focus}`}
          >
            <span>{lockedInputText}</span>
            <Lock size={16} aria-hidden="true" className="shrink-0 text-[#4A5955]" />
          </button>
        </div>
      </div>
    </section>
  );
}

/** Same two-column shape as the card, so the layout does not jump when the card arrives. */
export function LoginRequiredSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1120px] animate-pulse p-6" role="status" aria-label="Checking your session">
      <div className="grid overflow-hidden rounded-[20px] border border-[#DCE5E2] bg-white md:grid-cols-2">
        <div className="flex flex-col justify-center gap-5 p-6 md:p-12">
          <span className="h-3 w-24 rounded bg-[#E6EDEA]" />
          <span className="h-10 w-3/4 rounded bg-[#E6EDEA]" />
          <span className="h-4 w-full rounded bg-[#EFF4F2]" />
          <span className="h-4 w-2/3 rounded bg-[#EFF4F2]" />
          <div className="flex gap-3">
            <span className="h-11 w-24 rounded-lg bg-[#E6EDEA]" />
            <span className="h-11 w-40 rounded-lg bg-[#EFF4F2]" />
          </div>
        </div>
        <div className="flex flex-col justify-center gap-4 bg-[#0B2A22] p-6 md:p-10">
          <span className="h-3 w-32 rounded bg-white/15" />
          <span className="h-12 w-full rounded-xl bg-white/10" />
          <span className="h-12 w-full rounded-xl bg-white/10" />
          <span className="h-12 w-full rounded-xl bg-white/10" />
          <span className="h-11 w-full rounded-lg bg-white/60" />
        </div>
      </div>
      <span className="sr-only">Checking your session…</span>
    </div>
  );
}
