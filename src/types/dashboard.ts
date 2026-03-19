import type { DailyAggregate, GoalCompletion, AiDailySummary } from './health';
import type { PlanWorkout } from './plan';

export interface TodayDashboardResponse {
  today: DailyAggregate | null;
  yesterday: DailyAggregate | null;
  goalCompletion: GoalCompletion | null;
  aiSummary: AiDailySummary | null;
  todayWorkouts: PlanWorkout[];
}

export interface WeekTotals {
  totalSteps: number;
  totalCalories: number;
  avgSleepHours: number;
  avgActiveMinutes: number;
  avgHr?: number | null;
}

export interface WeekDeltas {
  steps: number | null;
  calories: number | null;
  sleep: number | null;
}

export interface WeekDashboardResponse {
  dailyAggregates: DailyAggregate[];
  thisWeekTotals: WeekTotals;
  lastWeekTotals: WeekTotals;
  deltas: WeekDeltas;
  goalCompletions: GoalCompletion[];
}
