/**
 * Auth store — persisted to localStorage so the session survives page refresh.
 *
 * State:
 *   user          — decoded user info (id, email)
 *   accessToken   — short-lived JWT
 *   refreshToken  — long-lived JWT (used by api.ts interceptor)
 *
 * The store intentionally contains no async logic — network calls live in
 * api.ts and the auth pages.  This keeps the store simple and testable.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { User } from "@/types/auth";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  login: (user: User, accessToken: string, refreshToken: string) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,

      login: (user, accessToken, refreshToken) =>
        set({ user, accessToken, refreshToken }),

      setTokens: (accessToken, refreshToken) =>
        set({ accessToken, refreshToken }),

      logout: () => set({ user: null, accessToken: null, refreshToken: null }),
    }),
    {
      name: "ta-auth", // localStorage key
      // Only persist the token fields — never persist sensitive intermediate state
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    }
  )
);
