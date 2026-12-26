import { lazy, Suspense, useEffect, useMemo } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useCelebrations } from '@/hooks/useCelebrations';
import { useMatch } from '@/hooks/useMatch';
import { derive } from '@/lib/match';
import { LegalPage } from '@/pages/legal';
import { LEGAL_DOCS } from '@/pages/legal/data';
import { LoginPage } from '@/pages/login';
import { MatchCentrePage } from '@/pages/match-centre';
import { NotFoundPage } from '@/pages/not-found';
import { ResetPasswordPage } from '@/pages/reset-password';
import { ServerErrorPage } from '@/pages/server-error';
import { OfflineOverlay } from '@/ui/offline-overlay';
import { SettingsPage } from '@/pages/settings';
import { DEFAULT_MATCH_ID } from '@/routes/pages';
import { useAppSelector } from '@/store/hooks';
import { Assistant } from '@/ui/assistant';
import { CelebrationBanner } from '@/ui/celebration-banner';
import { ErrorBoundary } from '@/ui/error-boundary';
import { Footer } from '@/ui/footer';
import { Header } from '@/ui/header';
import { MatchesTicker } from '@/ui/matches-ticker';
import { PlayerProfileProvider } from '@/ui/player-profile';
import { MatchCentreSkeleton } from '@/ui/skeletons';
import { StatusPage } from '@/ui/status-page';
import ClickSpark from '@/components/click-spark/ClickSpark';
import { WarmTooltipGroup } from '@/ui/warm-tooltip';

const PastMatchCentre = lazy(() => import('@/components/tournament/PastMatchCentre').then((m) => ({ default: m.PastMatchCentre })));

function MatchCentreRoute() {
  const announcement = useAppSelector((s) => s.match.announcement);
  const tab = useAppSelector((s) => s.match.tab);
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

      {view && derived ? (
        <>
          <MatchesTicker view={view} derived={derived} paused={paused} />
          <div className="mx-auto w-full max-w-[1180px] flex-1 px-3 pb-7 pt-2.5">
            <MatchCentrePage
              matchId={DEFAULT_MATCH_ID}
              view={view}
              derived={derived}
              connection={connection}
              paused={paused}
            />
          </div>
        </>
      ) : error ? (
        <>
          <MatchesTicker view={null} derived={null} paused={paused} />
          <div className="mx-auto w-full max-w-[1180px] flex-1 px-3 pb-7 pt-2.5">
            <div className="rounded-lg border border-line bg-white" role="status">
              <StatusPage
                code={errorCode}
                title={isFeedInterruption ? 'A little rain interruption!' : 'That delivery did not reach the score desk'}
                message={isFeedInterruption
                  ? "Play has been paused on our end. We're fixing the score feed and will be back with every ball, boundary, and wicket."
                  : error}
                onRetry={retry}
                rain={isFeedInterruption}
              />
            </div>
          </div>
        </>
      ) : (
        <MatchCentreSkeleton tab={tab} />
      )}

      <CelebrationBanner />
      <p className="sr-only" aria-live="polite">{announcement}</p>
    </>
  );
}

function PastMatchRoute() {
  const { fixtureId } = useParams();
  const parsedId = Number(fixtureId);
  const { view, paused, error, errorCode, retry } = useMatch(DEFAULT_MATCH_ID);
  const derived = useMemo(() => (view ? derive(view) : null), [view]);

  if (!Number.isInteger(parsedId) || parsedId < 1) {
    return <NotFoundPage />;
  }

  return (
    <>
      <MatchesTicker view={view} derived={derived} paused={paused} />
      <div className="mx-auto w-full max-w-[1180px] flex-1 px-3 pb-7 pt-2.5">
        {view && derived ? (
          <Suspense fallback={<MatchCentreSkeleton tab="live" />}>
            <PastMatchCentre fixtureId={parsedId} matchId={DEFAULT_MATCH_ID} view={view} derived={derived} />
          </Suspense>
        ) : error ? (
          <div className="rounded-lg border border-line bg-white" role="status">
            <StatusPage code={errorCode} title="That delivery did not reach the score desk" message={error} onRetry={retry} />
          </div>
        ) : (
          <MatchCentreSkeleton tab="live" />
        )}
      </div>
    </>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <ClickSpark
      sparkColor={['#009270', '#007358', '#ffcc00']}
      sparkCount={8}
      sparkSize={12}
      sparkRadius={26}
      duration={420}
      shape="line"
    >
      <BrowserRouter>
        <ScrollToTop />
        <WarmTooltipGroup delay={250} warmWindow={300} travel={280} lean={8}>
        <PlayerProfileProvider>
          <div className="flex min-h-screen flex-col">
            <ErrorBoundary><Header /></ErrorBoundary>
            <Routes>
              <Route path="/" element={<ErrorBoundary><MatchCentreRoute /></ErrorBoundary>} />
              <Route path="/past/:fixtureId" element={<ErrorBoundary><PastMatchRoute /></ErrorBoundary>} />
              <Route path="/login" element={<ErrorBoundary><LoginPage /></ErrorBoundary>} />
              <Route path="/settings" element={<ErrorBoundary><SettingsPage /></ErrorBoundary>} />
              <Route path="/reset-password" element={<ErrorBoundary><ResetPasswordPage /></ErrorBoundary>} />
              <Route path="/privacy" element={<ErrorBoundary><LegalPage doc={LEGAL_DOCS.privacy} /></ErrorBoundary>} />
              <Route path="/terms" element={<ErrorBoundary><LegalPage doc={LEGAL_DOCS.terms} /></ErrorBoundary>} />
              <Route path="/legal" element={<ErrorBoundary><LegalPage doc={LEGAL_DOCS.legal} /></ErrorBoundary>} />
              <Route path="/500" element={<ErrorBoundary><ServerErrorPage /></ErrorBoundary>} />
              <Route path="*" element={<ErrorBoundary><NotFoundPage /></ErrorBoundary>} />
            </Routes>
            <ErrorBoundary><Footer /></ErrorBoundary>
            <Assistant />
            <OfflineOverlay />
          </div>
        </PlayerProfileProvider>
        </WarmTooltipGroup>
      </BrowserRouter>
    </ClickSpark>
  );
}
