import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { authReducer, clearSession, setSession, TOKEN_KEY } from './authSlice';
import { matchReducer } from './matchSlice';

const tokenPersistence = createListenerMiddleware();

tokenPersistence.startListening({
  actionCreator: setSession,
  effect: (action) => {
    localStorage.setItem(TOKEN_KEY, action.payload.token);
  },
});

tokenPersistence.startListening({
  actionCreator: clearSession,
  effect: () => {
    localStorage.removeItem(TOKEN_KEY);
  },
});

export const store = configureStore({
  reducer: {
    auth: authReducer,
    match: matchReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().prepend(tokenPersistence.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
