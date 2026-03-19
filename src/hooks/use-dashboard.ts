'use client';

import { useEffect } from 'react';
import { useDashboardStore } from '@/stores/dashboard-store';

export function useTodayDashboard(): {
  data: ReturnType<typeof useDashboardStore>['todayData'];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const { todayData, isTodayLoading, todayError, fetchToday } = useDashboardStore();

  useEffect(() => {
    void fetchToday();
  }, [fetchToday]);

  return { data: todayData, isLoading: isTodayLoading, error: todayError, refresh: fetchToday };
}

export function useWeekDashboard(): {
  data: ReturnType<typeof useDashboardStore>['weekData'];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const { weekData, isWeekLoading, weekError, fetchWeek } = useDashboardStore();

  useEffect(() => {
    void fetchWeek();
  }, [fetchWeek]);

  return { data: weekData, isLoading: isWeekLoading, error: weekError, refresh: fetchWeek };
}
