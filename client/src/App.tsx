import { useMemo } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useCelebrations } from '@/hooks/useCelebrations';
import { useMatch } from '@/hooks/useMatch';
import { derive } from '@/lib/match';
import { LegalPage } from '@/pages/legal';
import { LEGAL_DOCS } from '@/pages/legal/data';
import { LoginPage } from '@/pages/login';
import { MatchCentrePage } from '@/pages/match-centre';
import { NotFoundPage } from '@/pages/not-found';
import { ServerErrorPage } from '@/pages/server-error';
import { DEFAULT_MATCH_ID } from '@/routes/pages';
import { useAppSelector } from '@/store/hooks';
import { CelebrationBanner } from '@/ui/celebration-banner';
import { ErrorBoundary } from '@/ui/error-boundary';
import { Footer } from '@/ui/footer';
import { Header } from '@/ui/header';
import { MatchesTicker } from '@/ui/matches-ticker';
import { PlayerProfileProvider } from '@/ui/player-profile';
import { StatusPage } from '@/ui/status-page';

function MatchCentreRoute() {
  const announcement = useAppSelector((s) => s.match.announcement);
  const { view, connection, paused, error, errorCode, retry } = useMatch(DEFAULT_MATCH_ID);
  const derived = useMemo(() => (view ? derive(view) : null), [view]);
  const isFeedInterruption = errorCode === 'OFF' || Number(errorCode) >= 500;

  useCelebrations(view, derived);

  return (
    <>
      <a
        className="absolute -left-[9999px] top-0 z-50 bg-white px-3.5 py-2.5 font-bold text-brand-dark focus:left-3 focus:top-3"
        href="#main"
      >
        Skip to the match
      </a>

      <MatchesTicker view={view} derived={derived} paused={paused} />

      <div className="mx-auto w-full max-w-[1180px] flex-1 px-3 pb-7 pt-2.5">
        {view && derived ? (
          <MatchCentrePage
            matchId={DEFAULT_MATCH_ID}
            view={view}
            derived={derived}
            connection={connection}
            paused={paused}
          />
        ) : (
          <div className="rounded-lg border border-line bg-white" role="status">
            {error ? (
              <StatusPage
                code={errorCode}
                title={isFeedInterruption ? 'A little rain interruption!' : 'That delivery did not reach the score desk'}
                message={isFeedInterruption
                  ? "Play has been paused on our end. We're fixing the score feed and will be back with every ball, boundary, and wicket."
                  : error}
                onRetry={retry}
                rain={isFeedInterruption}
              />
            ) : (
              <div className="flex flex-col items-center gap-3 px-5 py-12 text-center">
                <span
                  className="size-8 animate-spin rounded-full border-[3px] border-line border-t-brand motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <p className="text-sm text-muted">Connecting to Krikbuzz Live…</p>
              </div>
            )}
          </div>
        )}
      </div>

      <CelebrationBanner />
      <p className="sr-only" aria-live="polite">{announcement}</p>
    </>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <PlayerProfileProvider>
        <div className="flex min-h-screen flex-col">
          <ErrorBoundary><Header /></ErrorBoundary>
          <Routes>
            <Route path="/" element={<ErrorBoundary><MatchCentreRoute /></ErrorBoundary>} />
            <Route path="/login" element={<ErrorBoundary><LoginPage /></ErrorBoundary>} />
            <Route path="/privacy" element={<ErrorBoundary><LegalPage doc={LEGAL_DOCS.privacy} /></ErrorBoundary>} />
            <Route path="/terms" element={<ErrorBoundary><LegalPage doc={LEGAL_DOCS.terms} /></ErrorBoundary>} />
            <Route path="/legal" element={<ErrorBoundary><LegalPage doc={LEGAL_DOCS.legal} /></ErrorBoundary>} />
            <Route path="/500" element={<ErrorBoundary><ServerErrorPage /></ErrorBoundary>} />
            <Route path="*" element={<ErrorBoundary><NotFoundPage /></ErrorBoundary>} />
          </Routes>
          <ErrorBoundary><Footer /></ErrorBoundary>
        </div>
      </PlayerProfileProvider>
    </BrowserRouter>
  );
}
