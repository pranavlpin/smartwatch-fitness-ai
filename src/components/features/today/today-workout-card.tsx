'use client';

import { Dumbbell, Clock, Zap } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { PlanWorkout } from '@/types/plan';

export interface TodayWorkoutCardProps {
  readonly workouts: PlanWorkout[];
}

const INTENSITY_COLORS: Record<string, string> = {
  LOW: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  MEDIUM: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
  HIGH: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
};

export function TodayWorkoutCard({ workouts }: TodayWorkoutCardProps): React.ReactElement {
  if (workouts.length === 0) {
    return (
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Dumbbell className="h-5 w-5" /> Today&apos;s Workouts</CardTitle></CardHeader>
        <CardContent><p className="text-muted-foreground">No workouts planned for today. Rest day or generate a plan.</p></CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Dumbbell className="h-5 w-5" /> Today&apos;s Workouts</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {workouts.map((w) => (
          <div key={w.id} className="flex items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-3">
              <Dumbbell className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-medium">{w.workoutType?.name ?? 'Workout'}</p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" /> {w.durationMinutes} min
                  {w.sets && w.reps && <><Zap className="h-3 w-3 ml-2" /> {w.sets}x{w.reps}</>}
                </div>
              </div>
            </div>
            <Badge className={INTENSITY_COLORS[w.intensity] ?? ''}>{w.intensity}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
