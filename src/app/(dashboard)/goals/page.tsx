'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Flame } from 'lucide-react';
import { useTodayDashboard, useWeekDashboard } from '@/hooks/use-dashboard';
import type { GoalCompletion } from '@/types/health';

export default function GoalsPage(): React.ReactElement {
  const { data: todayData, isLoading: todayLoading } = useTodayDashboard();
  const { data: weekData, isLoading: weekLoading } = useWeekDashboard();

  if (todayLoading || weekLoading) {
    return <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div>;
  }

  const gc = todayData?.goalCompletion;
  const weekGoals = weekData?.goalCompletions ?? [];

  // Calculate streak
  const sortedGoals = [...weekGoals].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  let streak = 0;
  for (const g of sortedGoals) {
    if (g.stepGoalMet && g.sleepGoalMet && g.workoutGoalMet) streak++;
    else break;
  }

  return (
    <div className="space-y-6">
      {/* Streak Card */}
      <Card>
        <CardContent className="flex items-center gap-4 p-6">
          <Flame className="h-10 w-10 text-orange-500" />
          <div>
            <p className="text-3xl font-bold">{streak} day{streak !== 1 ? 's' : ''}</p>
            <p className="text-sm text-muted-foreground">Current goal streak</p>
          </div>
        </CardContent>
      </Card>

      {/* Today's Goals */}
      <Card>
        <CardHeader><CardTitle>Today&apos;s Goals</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {[
            { label: 'Steps', met: gc?.stepGoalMet, current: todayData?.today?.totalSteps ?? 0, target: 10000 },
            { label: 'Sleep', met: gc?.sleepGoalMet, current: Number((todayData?.today?.sleepHours ?? 0).toFixed(1)), target: 7.5 },
            { label: 'Workout', met: gc?.workoutGoalMet, current: gc?.workoutGoalMet ? 1 : 0, target: 1 },
          ].map((goal) => (
            <div key={goal.label} className="flex items-center gap-4">
              {goal.met ? <CheckCircle className="h-5 w-5 text-green-500" /> : <XCircle className="h-5 w-5 text-muted-foreground" />}
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{goal.label}</span>
                  <span className="text-xs text-muted-foreground">{goal.current} / {goal.target}</span>
                </div>
                <Progress value={goal.target > 0 ? Math.min((goal.current / goal.target) * 100, 100) : 0} className="mt-1" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Weekly History */}
      <Card>
        <CardHeader><CardTitle>This Week</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2">
            {weekGoals.map((g: GoalCompletion) => {
              const allMet = g.stepGoalMet && g.sleepGoalMet && g.workoutGoalMet;
              const someMet = g.stepGoalMet || g.sleepGoalMet || g.workoutGoalMet;
              return (
                <div key={g.id} className="flex flex-col items-center gap-1">
                  <span className="text-xs text-muted-foreground">
                    {new Date(g.date).toLocaleDateString('en-US', { weekday: 'short' })}
                  </span>
                  <Badge variant={allMet ? 'default' : someMet ? 'secondary' : 'outline'} className="h-8 w-8 justify-center rounded-full p-0">
                    {allMet ? '3' : `${[g.stepGoalMet, g.sleepGoalMet, g.workoutGoalMet].filter(Boolean).length}`}
                  </Badge>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted-foreground text-center">Number shows goals met out of 3 (steps, sleep, workout)</p>
        </CardContent>
      </Card>
    </div>
  );
}
