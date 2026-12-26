import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Connection, DelayReason, TossMessage } from '@/lib/feed';
import { reduce, type MatchView } from '@/lib/match';
import type { Ball, CelebrationBanner, ChatMessageView, MatchDetail, MatchTab } from '@/types/api';
import type { BatterIntroMessage, OverIntroMessage } from '@/types/messages';

export interface MatchSliceState {
  view: MatchView | null;
  connection: Connection;
  paused: boolean;
  tab: MatchTab;
  selectedPastMatchId: number | null;
  announcement: string;
  effectsEnabled: boolean;
  banner: CelebrationBanner | null;
  /** Play is stopped for a while: drinks, injury, tea, timeout, innings break, celebration, announcement or toss. */
  delay: { reason: DelayReason; endsAt: string } | null;
  toss: TossMessage | null;
  overIntro: OverIntroMessage | null;
  batterIntro: BatterIntroMessage | null;
  /** The last 500 fan-chat messages, oldest first. */
  chat: ChatMessageView[];
  /** One grounded commentary line per delivery sequence. */
  commentary: Record<number, string>;
}

const initialState: MatchSliceState = {
  view: null,
  connection: 'connecting',
  paused: false,
  tab: 'live',
  selectedPastMatchId: null,
  announcement: '',
  effectsEnabled: true,
  banner: null,
  delay: null,
  toss: null,
  overIntro: null,
  batterIntro: null,
  chat: [],
  commentary: {},
};

const matchSlice = createSlice({
  name: 'match',
  initialState,
  reducers: {
    loadMatch(state, action: PayloadAction<MatchDetail>) {
      if (state.toss && state.toss.cycle !== action.payload.cycle) state.toss = null;
      state.view = reduce(state.view, { type: 'load', detail: action.payload });
    },
    appendBalls(state, action: PayloadAction<Ball[]>) {
      state.view = reduce(state.view, { type: 'balls', balls: action.payload });
      state.delay = null;
      if (action.payload.length) state.overIntro = null;
      if (state.batterIntro && action.payload.some((ball) => ball.seq > state.batterIntro!.afterSeq)) state.batterIntro = null;
    },
    setConnection(state, action: PayloadAction<Connection>) {
      state.connection = action.payload;
    },
    setPaused(state, action: PayloadAction<boolean>) {
      state.paused = action.payload;
    },
    setDelay(state, action: PayloadAction<MatchSliceState['delay']>) {
      state.delay = action.payload;
    },
    setToss(state, action: PayloadAction<TossMessage | null>) {
      state.toss = action.payload;
    },
    setOverIntro(state, action: PayloadAction<OverIntroMessage | null>) {
      state.overIntro = action.payload;
    },
    setBatterIntro(state, action: PayloadAction<BatterIntroMessage | null>) {
      state.batterIntro = action.payload;
    },
    loadChat(state, action: PayloadAction<ChatMessageView[]>) {
      const merged = new Map<number, ChatMessageView>();
      for (const m of action.payload) merged.set(m.id, m);
      for (const m of state.chat) merged.set(m.id, m);
      state.chat = [...merged.values()].sort((a, b) => a.id - b.id).slice(-500);
    },
    addChat(state, action: PayloadAction<ChatMessageView>) {
      if (state.chat.some((m) => m.id === action.payload.id)) return;
      state.chat = [...state.chat, action.payload].slice(-500);
    },
    removeChatByUser(state, action: PayloadAction<string>) {
      state.chat = state.chat.filter((m) => m.user.id !== action.payload);
    },
    loadCommentary(state, action: PayloadAction<{ seq: number; text: string }[]>) {
      for (const item of action.payload) state.commentary[item.seq] = item.text;
    },
    addCommentary(state, action: PayloadAction<{ seq: number; text: string }>) {
      state.commentary[action.payload.seq] = action.payload.text;
    },
    setTab(state, action: PayloadAction<MatchTab>) {
      state.tab = action.payload;
      if (action.payload !== 'past') state.selectedPastMatchId = null;
    },
    openPastMatch(state, action: PayloadAction<number | null>) {
      state.tab = 'past';
      state.selectedPastMatchId = action.payload;
    },
    setAnnouncement(state, action: PayloadAction<string>) {
      state.announcement = action.payload;
    },
    toggleEffects(state) {
      state.effectsEnabled = !state.effectsEnabled;
    },
    showBanner(state, action: PayloadAction<CelebrationBanner>) {
      state.banner = action.payload;
    },
    clearBanner(state, action: PayloadAction<number>) {
      if (state.banner?.id === action.payload) {
        state.banner = null;
      }
    },
  },
});

export const {
  loadMatch,
  appendBalls,
  setConnection,
  setPaused,
  setDelay,
  setToss,
  setOverIntro,
  setBatterIntro,
  loadChat,
  addChat,
  removeChatByUser,
  loadCommentary,
  addCommentary,
  setTab,
  openPastMatch,
  setAnnouncement,
  toggleEffects,
  showBanner,
  clearBanner,
} = matchSlice.actions;

export const matchReducer = matchSlice.reducer;
