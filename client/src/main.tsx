import '@fontsource-variable/archivo/standard.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from '@/store';
import { App } from './App';
import './index.css';

// Clean up URLs left behind by the previous HashRouter deployment. Preserve
// the route, query string, and optional in-route fragment during conversion.
if (window.location.hash.startsWith('#/')) {
  const legacyRoute = new URL(window.location.hash.slice(1), window.location.origin);
  window.history.replaceState(window.history.state, '', `${legacyRoute.pathname}${legacyRoute.search}${legacyRoute.hash}`);
}

const queryClient = new QueryClient();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </Provider>
  </StrictMode>,
);
