import { z } from 'zod/v4';

// ──────────────────────────────────────────────
// Auth Validators
// ──────────────────────────────────────────────
export const registerSchema = z.object({
  email: z.email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1).optional(),
  age: z.number().int().min(13).max(120).optional(),
  weightKg: z.number().positive().optional(),
  heightCm: z.number().int().positive().optional(),
  gender: z.string().optional(),
  fitnessGoal: z.string().optional(),
  activityLevel: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

// ──────────────────────────────────────────────
// Health Sync Validators
// ──────────────────────────────────────────────
export const healthMetricSchema = z.object({
  timestamp: z.iso.datetime(),
  steps: z.number().int().min(0).default(0),
  heartRate: z.number().int().min(0).max(300).optional(),
  calories: z.number().min(0).default(0),
  distanceM: z.number().min(0).default(0),
  activeMinutes: z.number().min(0).default(0),
  floorsClimbed: z.number().int().min(0).default(0),
  stressScore: z.number().min(0).max(100).optional(),
  spo2: z.number().min(0).max(100).optional(),
  skinTemperature: z.number().optional(),
  batteryLevel: z.number().int().min(0).max(100).optional(),
});

export const healthSyncSchema = z.object({
  deviceId: z.string().uuid().optional(),
  metrics: z.array(healthMetricSchema).min(1).max(500),
});

export type HealthSyncInput = z.infer<typeof healthSyncSchema>;

// ──────────────────────────────────────────────
// Plan Validators
// ──────────────────────────────────────────────
export const planGenerateSchema = z.object({
  goal: z.string().min(1, 'Goal is required'),
  durationDays: z.number().int().refine((v) => [7, 14, 28].includes(v), {
    message: 'Duration must be 7, 14, or 28 days',
  }),
  excludedWorkoutTypes: z.array(z.string()).optional(),
});

export type PlanGenerateInput = z.infer<typeof planGenerateSchema>;

// ──────────────────────────────────────────────
// AI Response Validators
// ──────────────────────────────────────────────
export const aiWorkoutSchema = z.object({
  workoutType: z.string(),
  category: z.enum(['CARDIO', 'STRENGTH', 'FLEXIBILITY', 'BALANCE']),
  durationMinutes: z.number().int().positive(),
  intensity: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  sets: z.number().int().positive().optional(),
  reps: z.number().int().positive().optional(),
  targetHrZone: z.string().optional(),
  notes: z.string().optional(),
});

export const aiPlanDaySchema = z.object({
  dayNumber: z.number().int().positive(),
  restDay: z.boolean().default(false),
  stepTarget: z.number().int().min(0).default(8000),
  sleepTargetHours: z.number().min(0).default(7),
  calorieTarget: z.number().min(0).default(2000),
  workouts: z.array(aiWorkoutSchema).default([]),
});

export const aiPlanResponseSchema = z.object({
  planName: z.string(),
  days: z.array(aiPlanDaySchema).min(1),
});

export type AiPlanResponse = z.infer<typeof aiPlanResponseSchema>;

export const aiDailySummaryResponseSchema = z.object({
  recoveryScore: z.number().min(0).max(100),
  fatigueScore: z.number().min(0).max(100),
  summary: z.string(),
  recommendations: z.array(z.string()),
});

export type AiDailySummaryResponse = z.infer<typeof aiDailySummaryResponseSchema>;

// ──────────────────────────────────────────────
// Adherence Validators
// ──────────────────────────────────────────────
export const adherenceQuerySchema = z.object({
  planId: z.string().uuid().optional(),
});

export type AdherenceQueryInput = z.infer<typeof adherenceQuerySchema>;

export const adherenceAdjustSchema = z.object({
  adjustmentId: z.string().uuid(),
  accepted: z.boolean(),
});

export type AdherenceAdjustInput = z.infer<typeof adherenceAdjustSchema>;

export const deviationSchema = z.object({
  type: z.enum([
    'CONSISTENT_UNDERPERFORMANCE',
    'CONSISTENT_OVERPERFORMANCE',
    'SLEEP_DEFICIT',
    'HEART_RATE_ANOMALY',
    'MISSED_WORKOUTS',
    'INJURY_RISK',
  ]),
  metric: z.string(),
  message: z.string(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  data: z.record(z.unknown()),
});

export type Deviation = z.infer<typeof deviationSchema>;

export const aiAdjustmentResponseSchema = z.object({
  shouldAdjust: z.boolean(),
  reason: z.string(),
  adjustedPlan: aiPlanResponseSchema.optional().nullable(),
});

export type AiAdjustmentResponse = z.infer<typeof aiAdjustmentResponseSchema>;
