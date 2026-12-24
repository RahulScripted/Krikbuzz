import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ServerErrorPage } from '@/pages/server-error';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Catches a render error anywhere in the app and shows the friendly 500 page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) return <ServerErrorPage />;
    return this.props.children;
  }
}
