import { useEffect, useRef } from 'react';
import { fireFourCannon, fireSixCannon, fireWicketBurst, fireWinCannon, stopConfetti } from '@/lib/confetti';
import { mark, type Derived, type MatchView } from '@/lib/match';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setAnnouncement, showBanner } from '@/store/matchSlice';

/**
 * Watches live deliveries and match results to announce key moments
 * to screen readers and fire confetti celebrations without spamming on replay.
 */
export function useCelebrations(view: MatchView | null, derived: Derived | null) {
  const dispatch = useAppDispatch();
  const effectsEnabled = useAppSelector((s) => s.match.effectsEnabled);
  const lastCelebratedSeqRef = useRef<number | null>(null);
  const celebratedWinCycleRef = useRef<number | null>(null);
  const sawLiveInProgressCycleRef = useRef<number | null>(null);

  useEffect(() => {
    if (!view) return;
    if (lastCelebratedSeqRef.current === null) {
      lastCelebratedSeqRef.current = view.detail.lastSeq;
    }
  }, [view]);

  useEffect(() => () => stopConfetti(), []);

  useEffect(() => {
    if (!view) return;
    if (lastCelebratedSeqRef.current === null) lastCelebratedSeqRef.current = view.detail.lastSeq;
    const newBalls = view.balls.filter((ball) => ball.seq > lastCelebratedSeqRef.current!);
    if (newBalls.length === 0) return;
    lastCelebratedSeqRef.current = newBalls[newBalls.length - 1].seq;

    const notable = newBalls.filter((ball) => {
      const m = mark(ball);
      return m.tone === 'wicket' || m.tone === 'boundary' || (ball.isLegal && ball.ballInOver === 6);
    });
    const announcementBall = notable.at(-1);
    if (announcementBall) {
      const m = mark(announcementBall);
      const overDone = announcementBall.isLegal && announcementBall.ballInOver === 6;
      dispatch(
        setAnnouncement(
          `${m.words}. ${announcementBall.battingTeam} ${announcementBall.score.runs} for ${announcementBall.score.wickets}${overDone ? `, end of over ${announcementBall.over}` : ''}.`,
        ),
      );
    }

    for (const ball of newBalls) {
      const id = Date.now() + ball.seq;
      if (ball.runsBat === 6) {
        if (effectsEnabled) fireSixCannon();
        dispatch(showBanner({ id, tone: 'six', title: 'MAXIMUM SIX!', subtitle: `${ball.batter.name} launches it over the ropes` }));
      } else if (ball.runsBat === 4) {
        if (effectsEnabled) fireFourCannon();
        dispatch(showBanner({ id, tone: 'four', title: 'FOUR!', subtitle: `${ball.batter.name} finds the boundary` }));
      } else if (ball.wicket) {
        if (effectsEnabled) fireWicketBurst();
        dispatch(showBanner({ id, tone: 'wicket', title: 'WICKET!', subtitle: `${ball.wicket.playerName} (${ball.wicket.type})` }));
      }
    }
  }, [view, effectsEnabled, dispatch]);

  useEffect(() => {
    if (!derived) return;
    const cycle = derived.state.cycle;
    if (!derived.state.done) {
      sawLiveInProgressCycleRef.current = cycle;
      return;
    }
    if (!derived.result || celebratedWinCycleRef.current === cycle) return;
    if (sawLiveInProgressCycleRef.current !== cycle) return;
    celebratedWinCycleRef.current = cycle;

    const winner = derived.state.result?.winner ? derived.names[derived.state.result.winner] : null;
    if (effectsEnabled) fireWinCannon(winner);
    dispatch(
      showBanner({
        id: Date.now(),
        tone: 'win',
        title: winner ? `${winner.toUpperCase()} WIN!` : 'MATCH TIED!',
        subtitle: derived.result,
      }),
    );
  }, [derived, effectsEnabled, dispatch]);
}
