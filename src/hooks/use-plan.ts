'use client';

import { useEffect } from 'react';
import { useDashboardStore } from '@/stores/dashboard-store';

export function usePlan(): {
  plan: ReturnType<typeof useDashboardStore>['currentPlan'];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  generate: (input: { goal: string; durationDays: number; excludedWorkoutTypes?: string[] }) => Promise<void>;
} {
  const { currentPlan, isPlanLoading, planError, fetchCurrentPlan, generatePlan } = useDashboardStore();

  useEffect(() => {
    void fetchCurrentPlan();
  }, [fetchCurrentPlan]);

  return { plan: currentPlan, isLoading: isPlanLoading, error: planError, refresh: fetchCurrentPlan, generate: generatePlan };
}

export function useAdherence(): {
  data: ReturnType<typeof useDashboardStore>['adherenceData'];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  respondToAdjustment: (id: string, accept: boolean) => Promise<void>;
} {
  const { adherenceData, isAdherenceLoading, adherenceError, fetchAdherence, respondToAdjustment } = useDashboardStore();

  useEffect(() => {
    void fetchAdherence();
  }, [fetchAdherence]);

  return { data: adherenceData, isLoading: isAdherenceLoading, error: adherenceError, refresh: fetchAdherence, respondToAdjustment };
}
