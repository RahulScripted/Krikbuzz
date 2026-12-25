import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { setSession } from '@/store/authSlice';
import { useAppDispatch } from '@/store/hooks';

export type SimulateBody = Parameters<typeof api.simulate>[2];

export function useMatchQuery(matchId: string) {
  return useQuery({
    queryKey: ['match', matchId],
    queryFn: () => api.match(matchId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useInningsSummaries(matchId: string, cycle: number, completedInnings: number) {
  return useQuery({
    queryKey: ['match', matchId, 'summaries', cycle, completedInnings],
    queryFn: () => api.inningsSummaries(matchId),
    enabled: completedInnings > 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useMeQuery(token: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['auth', 'me', token],
    queryFn: () => api.me(token!),
    enabled: Boolean(token) && enabled,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useLoginMutation() {
  const dispatch = useAppDispatch();
  return useMutation({
    mutationFn: api.login,
    onSuccess: (session) => {
      dispatch(setSession(session));
    },
  });
}

export function useSignupMutation() {
  const dispatch = useAppDispatch();
  return useMutation({
    mutationFn: api.signup,
    onSuccess: (session) => {
      dispatch(setSession(session));
    },
  });
}

export function useSimulateMutation(matchId: string, token: string) {
  return useMutation({
    mutationFn: (body: SimulateBody) => api.simulate(matchId, token, body),
  });
}
