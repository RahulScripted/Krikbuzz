import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LiveFeed } from '@/lib/feed';
import { ApiError, api } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addChat, addCommentary, appendBalls, loadCommentary, loadMatch, removeChatByUser, setBatterIntro, setConnection, setDelay, setOverIntro, setPaused, setToss } from '@/store/matchSlice';
import { useMatchQuery } from './useQueries';

export function useMatch(matchId: string) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const view = useAppSelector((s) => s.match.view);
  const connection = useAppSelector((s) => s.match.connection);
  const paused = useAppSelector((s) => s.match.paused);

  const query = useMatchQuery(matchId);
  const [lastError, setLastError] = useState<Error | null>(null);
  const lastRefetchedDelayRef = useRef<string | null>(null);
  const { data: detail, refetch } = query;

  useEffect(() => {
    if (query.error instanceof Error) setLastError(query.error);
    else if (view && detail) setLastError(null);
  }, [query.error, detail, view]);
  const retry = useCallback(async () => {
    const result = await refetch();
    return result.isError;
  }, [refetch]);

  useEffect(() => {
    if (!detail) return;
    dispatch(loadMatch(detail));
    dispatch(setOverIntro(detail.nextDelivery?.ballInOver === 1 ? detail.nextDelivery : null));

    let active = true;
    void api.commentary(matchId, detail.cycleStartSeq - 1, detail.cycle, { latestOver: true })
      .then((result) => { if (active) dispatch(loadCommentary(result.commentary)); })
      .catch(() => undefined);

    const feed = new LiveFeed({
      matchId,
      since: detail.cycleStartSeq - 1,
      onBalls: (balls) => dispatch(appendBalls(balls)),
      onConnection: (state) => dispatch(setConnection(state)),
      onPaused: (value) => dispatch(setPaused(value)),
      onDelay: (value) => {
        dispatch(setDelay(value));
        if (value && (value.reason === 'announcement' || value.reason === 'toss')) {
          const delayKey = `${value.reason}:${value.endsAt}`;
          if (lastRefetchedDelayRef.current !== delayKey) {
            lastRefetchedDelayRef.current = delayKey;
            void retry();
          }
        }
      },
      onToss: (value) => dispatch(setToss(value)),
      onReset: retry,
      onChat: (message) => dispatch(addChat(message)),
      onChatRemoved: (userId) => dispatch(removeChatByUser(userId)),
      onCommentary: (message) => dispatch(addCommentary(message)),
      onOverIntro: (message) => dispatch(setOverIntro(message)),
      onBatterIntro: (message) => dispatch(setBatterIntro(message)),
      onLeaderboard: () => {
        void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      },
    });

    const wake = () => {
      if (document.visibilityState === 'visible') feed.wake();
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      active = false;
      feed.stop();
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [matchId, detail?.cycle, detail?.teamA, detail?.teamB, dispatch, retry]);

  const activeError = query.error instanceof Error ? query.error : query.error ? new Error(String(query.error)) : view ? null : lastError;
  const error = activeError?.message ?? null;
  const errorCode = activeError instanceof ApiError ? String(activeError.status || 'OFF') : '500';
  return { view, connection, paused, error, errorCode, retry };
}
