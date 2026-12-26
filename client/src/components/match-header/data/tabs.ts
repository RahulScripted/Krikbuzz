import { Activity, Award, BarChart3, Clock, FileText, Info, MessageSquare, Trophy, Users } from 'lucide-react';
import type { MatchTab } from '@/types/api';

export interface TabItem {
  id: MatchTab;
  label: string;
  icon: typeof Activity;
}

export const MATCH_TABS: TabItem[] = [
  { id: 'info', label: 'Info', icon: Info },
  { id: 'live', label: 'Live', icon: Activity },
  { id: 'scorecard', label: 'Scorecard', icon: FileText },
  { id: 'squads', label: 'Squads', icon: Users },
  { id: 'overs', label: 'Overs', icon: Clock },
  { id: 'graphs', label: 'Graphs', icon: BarChart3 },
  { id: 'predictions', label: 'Predictions', icon: Trophy },
  { id: 'tournament', label: 'Tournament', icon: Award },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
];
