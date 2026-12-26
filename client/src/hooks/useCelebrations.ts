import { useEffect, useRef } from 'react';
import { fireMilestone, fireSixCannon, fireWicketBurst, fireWinCannon, stopConfetti } from '@/lib/confetti';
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
  const milestoneRef = useRef<{ cycle: number; innings: number; runs: number } | null>(null);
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

    const alertsAllowed =
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      localStorage.getItem('krikbuzz.notify') !== '0';

    const sendNotification = (title: string, body: string) => {
      if (!alertsAllowed) return;
      try {
        new Notification(title, { body, icon: '/logo.svg' });
      } catch {
        // Ignore environments where Notification constructor is restricted.
      }
    };

    for (const ball of newBalls) {
      const id = Date.now() + ball.seq;
      if (ball.runsBat === 6) {
        if (effectsEnabled) fireSixCannon();
        dispatch(showBanner({ id, tone: 'six', title: 'MAXIMUM SIX!', subtitle: `${ball.batter.name} launches it over the ropes` }));
        if (document.hidden) {
          sendNotification(`Krikbuzz | SIX! ${ball.batter.name}`, `${ball.battingTeam} ${ball.score.runs}/${ball.score.wickets} (Over ${Math.max(0, ball.over - 1)}.${ball.ballInOver})`);
        }
      } else if (ball.runsBat === 4) {
        // Boundaries keep the banner; confetti is saved for sixes, wickets and milestones.
        dispatch(showBanner({ id, tone: 'four', title: 'FOUR!', subtitle: `${ball.batter.name} finds the boundary` }));
        if (document.hidden) {
          sendNotification(`Krikbuzz | FOUR! ${ball.batter.name}`, `${ball.battingTeam} ${ball.score.runs}/${ball.score.wickets} (Over ${Math.max(0, ball.over - 1)}.${ball.ballInOver})`);
        }
      } else if (ball.wicket) {
        if (effectsEnabled) fireWicketBurst();
        dispatch(showBanner({ id, tone: 'wicket', title: 'WICKET!', subtitle: `${ball.wicket.playerName} (${ball.wicket.type})` }));
        sendNotification(`Krikbuzz · WICKET! ${ball.wicket.playerName}`, `${ball.wicket.type} · ${ball.battingTeam} ${ball.score.runs}/${ball.score.wickets}`);
      }

      // A short gold burst when the batting side passes 50, 100, 150 or 200.
      const previous = milestoneRef.current;
      const sameInnings = previous && previous.cycle === ball.cycle && previous.innings === ball.innings;
      const before = sameInnings ? previous!.runs : 0;
      const crossed = [50, 100, 150, 200].find((mark) => before < mark && ball.score.runs >= mark);
      milestoneRef.current = { cycle: ball.cycle, innings: ball.innings, runs: ball.score.runs };
      if (crossed && effectsEnabled) fireMilestone();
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
