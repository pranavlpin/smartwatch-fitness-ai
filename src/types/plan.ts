import type { GoalCompletion, WorkoutType, WorkoutIntensity } from './health';

export type PlanStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface PlanWorkout {
  id: string;
  planDayId: string;
  workoutTypeId: string | null;
  durationMinutes: number;
  intensity: WorkoutIntensity;
  targetHrZone: string | null;
  sets: number | null;
  reps: number | null;
  notes: string | null;
  orderIndex: number;
  workoutType: WorkoutType | null;
}

export interface PlanDay {
  id: string;
  planId: string;
  date: string;
  stepTarget: number;
  sleepTargetHours: number;
  calorieTarget: number;
  recoveryScoreTarget: number | null;
  planWorkouts: PlanWorkout[];
  completion: GoalCompletion | null;
}

export interface FitnessPlan {
  id: string;
  userId: string;
  planName: string;
  startDate: string;
  endDate: string;
  aiPrompt: string | null;
  status: PlanStatus;
  createdAt: string;
  planDays: PlanDay[];
}

export type DeviationType =
  | 'CONSISTENT_UNDERPERFORMANCE'
  | 'CONSISTENT_OVERPERFORMANCE'
  | 'SLEEP_DEFICIT'
  | 'HEART_RATE_ANOMALY'
  | 'MISSED_WORKOUTS'
  | 'INJURY_RISK';

export interface Deviation {
  type: DeviationType;
  metric: string;
  message: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  data: Record<string, unknown>;
}

export interface AdherenceScore {
  date: string;
  stepAdherence: number;
  sleepAdherence: number;
  calorieAdherence: number;
  workoutAdherence: number;
  overallAdherence: number;
  deviations: Deviation[];
}

export interface PlanAdjustment {
  id: string;
  date: string;
  adjustmentReason: string;
  newPlanJson: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdherenceResponse {
  planId: string;
  planName: string;
  overallPlanAdherence: number;
  dailyScores: AdherenceScore[];
  pendingAdjustments: PlanAdjustment[];
}
