'use client';

import { Footprints, Flame, Moon, Activity } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useTodayDashboard } from '@/hooks/use-dashboard';
import { MetricRing } from '@/components/features/today/metric-ring';
import { TodaySummaryCard } from '@/components/features/today/today-summary-card';
import { AIInsightCard } from '@/components/features/today/ai-insight-card';
import { TodayWorkoutCard } from '@/components/features/today/today-workout-card';

export default function TodayPage(): React.ReactElement {
  const { data, isLoading } = useTodayDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-48" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
        <Skeleton className="h-48" />
      </div>
    );
  }

  const today = data?.today;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricRing label="Steps" current={today?.totalSteps ?? 0} target={10000} unit="steps" color="text-blue-500" icon={<Footprints className="h-4 w-4 text-blue-500" />} />
        <MetricRing label="Calories" current={Math.round(today?.calories ?? 0)} target={2000} unit="kcal" color="text-orange-500" icon={<Flame className="h-4 w-4 text-orange-500" />} />
        <MetricRing label="Sleep" current={Number((today?.sleepHours ?? 0).toFixed(1))} target={8} unit="hours" color="text-purple-500" icon={<Moon className="h-4 w-4 text-purple-500" />} />
        <MetricRing label="Active" current={Math.round(today?.activeMinutes ?? 0)} target={60} unit="min" color="text-green-500" icon={<Activity className="h-4 w-4 text-green-500" />} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <TodaySummaryCard today={data?.today ?? null} yesterday={data?.yesterday ?? null} />
        <AIInsightCard summary={data?.aiSummary ?? null} />
      </div>
      <TodayWorkoutCard workouts={data?.todayWorkouts ?? []} />
    </div>
  );
}
