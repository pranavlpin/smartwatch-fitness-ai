'use client';

import { create } from 'zustand';
import { fetchApi } from '@/lib/fetch-api';
import type { TodayDashboardResponse, WeekDashboardResponse } from '@/types/dashboard';
import type { FitnessPlan, AdherenceResponse } from '@/types/plan';

interface DashboardState {
  todayData: TodayDashboardResponse | null;
  isTodayLoading: boolean;
  todayError: string | null;
  weekData: WeekDashboardResponse | null;
  isWeekLoading: boolean;
  weekError: string | null;
  currentPlan: FitnessPlan | null;
  isPlanLoading: boolean;
  planError: string | null;
  adherenceData: AdherenceResponse | null;
  isAdherenceLoading: boolean;
  adherenceError: string | null;
}

interface DashboardActions {
  fetchToday: () => Promise<void>;
  fetchWeek: () => Promise<void>;
  fetchCurrentPlan: () => Promise<void>;
  fetchAdherence: () => Promise<void>;
  generatePlan: (input: { goal: string; durationDays: number; excludedWorkoutTypes?: string[] }) => Promise<void>;
  respondToAdjustment: (adjustmentId: string, accepted: boolean) => Promise<void>;
}

type DashboardStore = DashboardState & DashboardActions;

export const useDashboardStore = create<DashboardStore>((set) => ({
  todayData: null, isTodayLoading: false, todayError: null,
  weekData: null, isWeekLoading: false, weekError: null,
  currentPlan: null, isPlanLoading: false, planError: null,
  adherenceData: null, isAdherenceLoading: false, adherenceError: null,

  fetchToday: async (): Promise<void> => {
    set({ isTodayLoading: true, todayError: null });
    try {
      const data = await fetchApi<TodayDashboardResponse>('/api/dashboard/today');
      set({ todayData: data, isTodayLoading: false });
    } catch (err) {
      set({ todayError: err instanceof Error ? err.message : 'Failed to load', isTodayLoading: false });
    }
  },

  fetchWeek: async (): Promise<void> => {
    set({ isWeekLoading: true, weekError: null });
    try {
      const data = await fetchApi<WeekDashboardResponse>('/api/dashboard/week');
      set({ weekData: data, isWeekLoading: false });
    } catch (err) {
      set({ weekError: err instanceof Error ? err.message : 'Failed to load', isWeekLoading: false });
    }
  },

  fetchCurrentPlan: async (): Promise<void> => {
    set({ isPlanLoading: true, planError: null });
    try {
      const data = await fetchApi<{ plan: FitnessPlan | null }>('/api/plan/current');
      set({ currentPlan: data.plan, isPlanLoading: false });
    } catch (err) {
      set({ planError: err instanceof Error ? err.message : 'Failed to load', isPlanLoading: false });
    }
  },

  fetchAdherence: async (): Promise<void> => {
    set({ isAdherenceLoading: true, adherenceError: null });
    try {
      const data = await fetchApi<AdherenceResponse>('/api/plan/adherence');
      set({ adherenceData: data, isAdherenceLoading: false });
    } catch (err) {
      set({ adherenceError: err instanceof Error ? err.message : 'Failed to load', isAdherenceLoading: false });
    }
  },

  generatePlan: async (input): Promise<void> => {
    set({ isPlanLoading: true, planError: null });
    try {
      const plan = await fetchApi<FitnessPlan>('/api/plan/generate', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      set({ currentPlan: plan, isPlanLoading: false });
    } catch (err) {
      set({ planError: err instanceof Error ? err.message : 'Failed to generate', isPlanLoading: false });
    }
  },

  respondToAdjustment: async (adjustmentId, accepted): Promise<void> => {
    await fetchApi('/api/plan/adherence/adjust', {
      method: 'POST',
      body: JSON.stringify({ adjustmentId, accepted }),
    });
  },
}));
