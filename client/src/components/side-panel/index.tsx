import type { Derived, MatchView } from '@/lib/match';
import { AdminControls } from './components/AdminControls';

interface Props {
  view: MatchView;
  derived: Derived;
  matchId: string;
}

export function SidePanel({ matchId }: Props) {
  return (
    <aside className="flex flex-col gap-3" aria-label="Match centre widgets">
      <AdminControls matchId={matchId} />
    </aside>
  );
}
