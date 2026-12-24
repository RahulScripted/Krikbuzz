import { useMeQuery } from '@/hooks/useQueries';
import { useAppSelector } from '@/store/hooks';

/**
 * Tells a signed-in-only tab three things: who is signed in, and whether the
 * stored session is still being checked. The check stops a locked card from
 * flashing on a reload for a user who is already signed in.
 */
export function useAuthGate() {
  const token = useAppSelector((s) => s.auth.token);
  const user = useAppSelector((s) => s.auth.user);
  const me = useMeQuery(token, !user);
  const loading = Boolean(token) && !user && !me.isError;

  return { user, loading };
}
