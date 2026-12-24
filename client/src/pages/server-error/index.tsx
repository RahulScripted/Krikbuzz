import { StatusPage } from '@/ui/status-page';

/** Shown when the app or the server fails. It never shows a raw error or a stack trace. */
export function ServerErrorPage() {
  return (
    <StatusPage
      code="500"
      title="The scorecard took a bad bounce"
      message="We hit a problem while bringing this part of Krikbuzz to you."
      hint="Your place in the match is safe. Give it another try in a moment."
    />
  );
}
