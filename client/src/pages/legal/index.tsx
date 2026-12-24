import { ArrowLeft } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandMark } from '@/ui/header/components/BrandMark';
import type { LegalDoc } from './data';

const PAGES = [
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/terms', label: 'Terms & Conditions' },
  { to: '/legal', label: 'Legal' },
];

const pill = ({ isActive }: { isActive: boolean }) =>
  `rounded-full border px-3 py-1 text-[0.8rem] font-bold transition-colors ${
    isActive
      ? 'border-brand bg-brand text-white'
      : 'border-line bg-[#f4f6f5] text-gray-700 hover:border-brand hover:text-brand-dark'
  }`;

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const navigate = useNavigate();

  return (
    <>
      <header className="sticky top-0 z-40 bg-brand text-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
        <div className="mx-auto flex min-h-[50px] w-full max-w-[1180px] items-center justify-between gap-2.5 px-3">
          <BrandMark onClick={() => navigate('/')} />

          <Link
            to="/"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/50 bg-white/15 px-3 py-1.5 text-[0.8rem] font-bold transition-colors hover:bg-white/25"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Back to Live
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] flex-1 px-3 pb-7 pt-3.5">
        <article className="mx-auto max-w-[820px] rounded-[10px] border border-line bg-white px-4 py-5 shadow-card sm:px-[18px] sm:py-6">
          <p className="text-[0.7rem] font-extrabold tracking-[0.1em] text-brand uppercase">Krikbuzz Live</p>
          <h1 className="mt-1 mb-2 text-[clamp(1.35rem,3vw,1.75rem)] font-extrabold tracking-[-0.02em] text-gray-900">
            {doc.title}
          </h1>
          <p className="mb-1.5 text-[0.92rem] text-gray-700">{doc.intro}</p>
          <p className="mb-3.5 text-[0.78rem] text-muted">Last updated: {doc.updated}</p>

          <nav className="mb-1.5 flex flex-wrap gap-1.5 border-b border-line pb-3.5" aria-label="Policy pages">
            {PAGES.map((p) => (
              <NavLink key={p.to} to={p.to} className={pill}>
                {p.label}
              </NavLink>
            ))}
          </nav>

          {doc.blocks.map((block) => (
            <section key={block.heading} className="mt-4">
              <h2 className="mb-1.5 text-[0.98rem] font-extrabold text-gray-900">{block.heading}</h2>
              {block.body.map((p) => (
                <p key={p} className="mb-1.5 text-[0.88rem] leading-[1.6] text-gray-700">{p}</p>
              ))}
            </section>
          ))}

          <p className="mt-5 border-t border-line pt-3.5 text-[0.82rem] text-muted">
            Questions? Write to{' '}
            <a className="font-semibold text-brand-dark" href="mailto:hello@krikbuzz.live">
              hello@krikbuzz.live
            </a>.
          </p>
        </article>
      </main>
    </>
  );
}
