export interface DailyAggregate {
  id: string;
  userId: string;
  date: string;
  totalSteps: number;
  avgHr: number | null;
  maxHr: number | null;
  minHr: number | null;
  sleepHours: number;
  activeMinutes: number;
  calories: number;
  createdAt: string;
}

export interface GoalCompletion {
  id: string;
  userId: string;
  date: string;
  stepGoalMet: boolean;
  sleepGoalMet: boolean;
  workoutGoalMet: boolean;
  createdAt: string;
}

export interface AiDailySummary {
  id: string;
  userId: string;
  date: string;
  recoveryScore: number | null;
  fatigueScore: number | null;
  aiSummary: string;
  recommendations: string[] | Record<string, unknown> | null;
  generatedAt: string;
}

export type WorkoutCategory = 'CARDIO' | 'STRENGTH' | 'FLEXIBILITY' | 'BALANCE';
export type WorkoutIntensity = 'LOW' | 'MEDIUM' | 'HIGH';

export interface WorkoutType {
  id: string;
  name: string;
  category: WorkoutCategory;
}
