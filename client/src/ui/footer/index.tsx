import { NavLink } from 'react-router-dom';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `border-b font-semibold transition-colors ${
    isActive
      ? 'border-white/60 text-white'
      : 'border-transparent text-gray-200 hover:border-white/60 hover:text-white'
  }`;

export function Footer() {
  return (
    <footer className="bg-[#2f3336] py-3.5 text-[0.78rem] text-[#cbd5d1]">
      <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-2 px-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <span><strong className="text-white">krikbuzz</strong> — Real-time cricket match centre</span>

        <nav className="flex flex-wrap gap-3.5" aria-label="Legal">
          <NavLink to="/privacy" className={linkClass}>Privacy Policy</NavLink>
          <NavLink to="/terms" className={linkClass}>Terms &amp; Conditions</NavLink>
          <NavLink to="/legal" className={linkClass}>Legal</NavLink>
        </nav>

        <span className="opacity-70">© 2026 krikbuzz</span>
      </div>
    </footer>
  );
}
