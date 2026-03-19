'use client';

import { useState } from 'react';
import { Footprints, Flame, Moon, Activity, ChevronLeft, ChevronRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useTodayDashboard } from '@/hooks/use-dashboard';
import { MetricRing } from '@/components/features/today/metric-ring';
import { TodaySummaryCard } from '@/components/features/today/today-summary-card';
import { AIInsightCard } from '@/components/features/today/ai-insight-card';
import { TodayWorkoutCard } from '@/components/features/today/today-workout-card';
import { MotivationalCard } from '@/components/features/today/motivational-card';
import { formatDate } from '@/lib/utils';

function formatDisplayDate(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function TodayPage(): React.ReactElement {
  const todayStr = formatDate(new Date());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const { data, isLoading } = useTodayDashboard(selectedDate);

  const isToday = selectedDate === todayStr;

  const goToPrevDay = (): void => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    setSelectedDate(formatDate(d));
  };

  const goToNextDay = (): void => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    const next = formatDate(d);
    if (next <= todayStr) setSelectedDate(next);
  };

  const dayData = data?.today;

  // Extract motivational message from AI summary recommendations
  const recs = data?.aiSummary?.recommendations;
  const motivational = recs && typeof recs === 'object' && !Array.isArray(recs)
    ? recs as Record<string, unknown>
    : null;

  return (
    <div className="space-y-6">
      {/* Date Navigation */}
      <div className="flex items-center justify-center gap-3">
        <Button variant="ghost" size="icon" onClick={goToPrevDay}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="text-center min-w-[180px]">
          <p className="text-lg font-semibold">{formatDisplayDate(selectedDate)}</p>
          {isToday && <p className="text-xs text-muted-foreground">Today</p>}
        </div>
        <Button variant="ghost" size="icon" onClick={goToNextDay} disabled={isToday}>
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      {isLoading ? (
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
      ) : (
        <>
          {isToday && motivational?.motivationalMessage && (
            <MotivationalCard
              message={motivational.motivationalMessage as string}
              messageType={motivational.messageType as 'celebration' | 'encouragement' | 'gentle_nudge' | 'rest_reminder'}
              adherenceScore={typeof motivational.adherenceScore === 'number' ? motivational.adherenceScore : null}
            />
          )}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricRing label="Steps" current={dayData?.totalSteps ?? 0} target={10000} unit="steps" color="text-blue-500" icon={<Footprints className="h-4 w-4 text-blue-500" />} />
            <MetricRing label="Calories" current={Math.round(dayData?.calories ?? 0)} target={2000} unit="kcal" color="text-orange-500" icon={<Flame className="h-4 w-4 text-orange-500" />} />
            <MetricRing label="Sleep" current={Number((dayData?.sleepHours ?? 0).toFixed(1))} target={8} unit="hours" color="text-purple-500" icon={<Moon className="h-4 w-4 text-purple-500" />} />
            <MetricRing label="Active" current={Math.round(dayData?.activeMinutes ?? 0)} target={60} unit="min" color="text-green-500" icon={<Activity className="h-4 w-4 text-green-500" />} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <TodaySummaryCard today={data?.today ?? null} yesterday={data?.yesterday ?? null} />
            <AIInsightCard summary={data?.aiSummary ?? null} />
          </div>
          <TodayWorkoutCard workouts={data?.todayWorkouts ?? []} />
        </>
      )}
    </div>
  );
}
