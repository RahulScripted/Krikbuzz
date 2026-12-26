import { ArrowUp } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import developerImg from '@/assets/developer.webp';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `px-2.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition-colors ${
    isActive
      ? 'bg-brand text-white'
      : 'text-ink/80 hover:bg-brand hover:text-white'
  }`;

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
      <path d="M12 .5a12 12 0 0 0-3.79 23.4c.6.11.82-.26.82-.58v-2.02c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.74.08-.74 1.2.09 1.84 1.24 1.84 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.8 5.63-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z" />
    </svg>
  );
}

function LinkedinIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}

// Deterministic mini contribution grid for the GitHub hover card
const HEAT = Array.from({ length: 7 * 18 }, (_, i) => {
  const v = (i * 37 + (i % 7) * 13 + Math.floor(i / 7) * 19) % 10;
  if (v < 3) return 'bg-[#2a2926]';
  if (v < 6) return 'bg-[#065f46]';
  if (v < 8) return 'bg-[#009270]';
  return 'bg-[#34d399]';
});

export function Footer() {
  return (
    <footer className="mt-6 border-t border-line bg-white">
      <div className="mx-auto w-full max-w-[1180px] px-4 pb-8 pt-10 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <div>
            <p className="text-5xl font-black leading-none tracking-[-0.05em] text-ink sm:text-7xl">
              krik<span className="text-brand">buzz</span>
            </p>
            <p className="mt-1 inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-muted">
              Real-time cricket match centre
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 md:items-end">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-[#f7faf8] px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.08em] text-ink transition-colors hover:border-brand hover:bg-brand hover:text-white"
            >
              <ArrowUp size={13} aria-hidden="true" />
              Back to top
            </button>

            <nav aria-label="Legal" className="flex flex-wrap gap-1">
              <NavLink to="/privacy" className={linkClass}>Privacy Policy</NavLink>
              <NavLink to="/terms" className={linkClass}>Terms &amp; Conditions</NavLink>
              <NavLink to="/legal" className={linkClass}>Legal</NavLink>
            </nav>

            <p className="text-[11px] font-medium text-muted">
              Team logos credited to{' '}
              <a
                href="https://www.footylogos.com/competition/indian-premier-league"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-brand-dark underline-offset-2 hover:underline"
              >
                FootyLogos
              </a>
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-line pt-5 text-xs text-muted sm:flex-row">
          <div className="flex items-center gap-2.5">
            <span>© {new Date().getFullYear()} Krikbuzz Live | All match data is simulated for demo purposes.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
