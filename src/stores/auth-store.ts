'use client';

import { create } from 'zustand';
import { fetchApi } from '@/lib/fetch-api';

interface User {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

interface AuthActions {
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    email: string;
    password: string;
    name?: string;
    age?: number;
    weightKg?: number;
    heightCm?: number;
    fitnessGoal?: string;
    activityLevel?: string;
  }) => Promise<void>;
  logout: () => void;
  clearError: () => void;
}

type AuthStore = AuthState & AuthActions;

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,

  login: async (email, password): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      const data = await fetchApi<{ user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      set({ user: data.user, isAuthenticated: true, isLoading: false });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Login failed', isLoading: false });
    }
  },

  register: async (data): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      const result = await fetchApi<{ user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      set({ user: result.user, isAuthenticated: true, isLoading: false });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Registration failed', isLoading: false });
    }
  },

  logout: (): void => {
    set({ user: null, isAuthenticated: false });
  },

  clearError: (): void => {
    set({ error: null });
  },
}));
