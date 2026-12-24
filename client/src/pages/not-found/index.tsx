import { StatusPage } from '@/ui/status-page';

/** Shown for a link that does not exist in the app. */
export function NotFoundPage() {
  return (
    <StatusPage
      code="404"
      title="That page sailed past the boundary"
      message="We could not find the page you were looking for. The address may have a typo or an old link."
      hint="Head back to the live match and keep following the action."
    />
  );
}
