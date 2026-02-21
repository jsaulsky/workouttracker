import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, Preferences } from '../api/auth';

interface AuthState {
  token: string | null;
  user: User | null;
  preferences: Preferences | null;
  setAuth: (token: string, user: User, preferences?: Preferences) => void;
  setPreferences: (prefs: Preferences) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      preferences: null,
      setAuth: (token, user, preferences) => {
        localStorage.setItem('token', token);
        set({ token, user, preferences: preferences ?? null });
      },
      setPreferences: (preferences) => set({ preferences }),
      logout: () => {
        localStorage.removeItem('token');
        set({ token: null, user: null, preferences: null });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ token: state.token, user: state.user, preferences: state.preferences }),
    }
  )
);
