import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Session, User } from '@/types/api';

export const TOKEN_KEY = 'krikbuzz.token';

export interface AuthState {
  token: string | null;
  user: User | null;
}

const initialState: AuthState = {
  token: typeof localStorage === 'undefined' ? null : localStorage.getItem(TOKEN_KEY),
  user: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession(state, action: PayloadAction<Session>) {
      state.token = action.payload.token;
      state.user = action.payload.user;
    },
    setUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    clearSession(state) {
      state.token = null;
      state.user = null;
    },
  },
});

export const { setSession, setUser, clearSession } = authSlice.actions;
export const authReducer = authSlice.reducer;
