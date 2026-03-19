import { prisma } from './db';
import { clamp } from './utils';
import type { Deviation } from './validators';

// ──────────────────────────────────────────────
// Pure Calculation Functions
// ──────────────────────────────────────────────

export interface DailyAdherenceInput {
  actualSteps: number;
  targetSteps: number;
  actualSleepHours: number;
  targetSleepHours: number;
  actualCalories: number;
  targetCalories: number;
  completedWorkouts: number;
  plannedWorkouts: number;
}

export interface DailyAdherenceResult {
  stepAdherence: number;
  sleepAdherence: number;
  calorieAdherence: number;
  workoutAdherence: number;
  overallAdherence: number;
}

export function calculateStepAdherence(actual: number, target: number): number {
  if (target <= 0) return 0;
  return clamp(Math.round((actual / target) * 100), 0, 100);
}

export function calculateSleepAdherence(actual: number, target: number): number {
  if (target <= 0) return 0;
  return clamp(Math.round(100 - (Math.abs(actual - target) / target) * 100), 0, 100);
}

export function calculateCalorieAdherence(actual: number, target: number): number {
  if (target <= 0) return 0;
  return clamp(Math.round((actual / target) * 100), 0, 100);
}

export function calculateWorkoutAdherence(completed: number, planned: number): number {
  if (planned <= 0) return 100; // rest day = full adherence
  return clamp(Math.round((completed / planned) * 100), 0, 100);
}

export function calculateOverallAdherence(scores: {
  step: number;
  sleep: number;
  calorie: number;
  workout: number;
}): number {
  // Weighted: steps 25%, workouts 35%, sleep 25%, calories 15%
  return Math.round(
    scores.step * 0.25 +
    scores.workout * 0.35 +
    scores.sleep * 0.25 +
    scores.calorie * 0.15,
  );
}

export function calculateDailyAdherence(input: DailyAdherenceInput): DailyAdherenceResult {
  const stepAdherence = calculateStepAdherence(input.actualSteps, input.targetSteps);
  const sleepAdherence = calculateSleepAdherence(input.actualSleepHours, input.targetSleepHours);
  const calorieAdherence = calculateCalorieAdherence(input.actualCalories, input.targetCalories);
  const workoutAdherence = calculateWorkoutAdherence(input.completedWorkouts, input.plannedWorkouts);
  const overallAdherence = calculateOverallAdherence({
    step: stepAdherence,
    sleep: sleepAdherence,
    calorie: calorieAdherence,
    workout: workoutAdherence,
  });

  return { stepAdherence, sleepAdherence, calorieAdherence, workoutAdherence, overallAdherence };
}

// ──────────────────────────────────────────────
// Deviation Detection
// ──────────────────────────────────────────────

interface RecentScore {
  date: Date;
  overallAdherence: number;
  stepAdherence: number;
  sleepAdherence: number;
  workoutAdherence: number;
}

interface RecentAggregate {
  date: Date;
  sleepHours: number;
  avgHr: number | null;
  activeMinutes: number;
}

export function detectDeviations(
  recentScores: RecentScore[],
  recentAggregates: RecentAggregate[],
  baselineRestingHr: number | null,
  completedWorkoutCount: number,
  plannedWorkoutCount: number,
  plannedActiveMinutes: number,
): Deviation[] {
  const deviations: Deviation[] = [];
  const last3Scores = recentScores.slice(-3);

  // Rule 1: Consistent underperformance (<60% for 3+ days)
  if (last3Scores.length >= 3 && last3Scores.every((s) => s.overallAdherence < 60)) {
    deviations.push({
      type: 'CONSISTENT_UNDERPERFORMANCE',
      metric: 'overall',
      message: 'Overall adherence has been below 60% for 3+ consecutive days. Consider reducing workout intensity.',
      severity: 'HIGH',
      data: { scores: last3Scores.map((s) => s.overallAdherence) },
    });
  }

  // Rule 2: Consistent overperformance (>120% uncapped for 3+ days)
  // Use step adherence uncapped as a proxy for overperformance
  if (last3Scores.length >= 3 && last3Scores.every((s) => s.stepAdherence >= 100 && s.workoutAdherence >= 100)) {
    deviations.push({
      type: 'CONSISTENT_OVERPERFORMANCE',
      metric: 'overall',
      message: 'You are consistently exceeding all targets. Consider increasing intensity for more challenge.',
      severity: 'LOW',
      data: { scores: last3Scores.map((s) => s.overallAdherence) },
    });
  }

  // Rule 3: Sleep deficit (<6h avg over last 3 days)
  const last3Aggregates = recentAggregates.slice(-3);
  if (last3Aggregates.length >= 3) {
    const avgSleep = last3Aggregates.reduce((sum, a) => sum + a.sleepHours, 0) / last3Aggregates.length;
    if (avgSleep < 6) {
      deviations.push({
        type: 'SLEEP_DEFICIT',
        metric: 'sleep',
        message: `Average sleep over the last 3 days is ${avgSleep.toFixed(1)}h. Reduce workout intensity and prioritize rest.`,
        severity: 'HIGH',
        data: { avgSleep, days: last3Aggregates.map((a) => a.sleepHours) },
      });
    }
  }

  // Rule 4: Heart rate anomaly (resting HR >15% above baseline)
  if (baselineRestingHr && last3Aggregates.length > 0) {
    const latestHr = last3Aggregates[last3Aggregates.length - 1].avgHr;
    if (latestHr && latestHr > baselineRestingHr * 1.15) {
      deviations.push({
        type: 'HEART_RATE_ANOMALY',
        metric: 'heart_rate',
        message: `Resting heart rate (${latestHr} bpm) is elevated above baseline (${baselineRestingHr} bpm). Consider a recovery day.`,
        severity: 'MEDIUM',
        data: { latestHr, baseline: baselineRestingHr },
      });
    }
  }

  // Rule 5: Missed workouts (2+ planned workouts skipped)
  const missedWorkouts = plannedWorkoutCount - completedWorkoutCount;
  if (missedWorkouts >= 2) {
    deviations.push({
      type: 'MISSED_WORKOUTS',
      metric: 'workouts',
      message: `${missedWorkouts} planned workouts missed recently. Consider simplifying your workout routine.`,
      severity: 'MEDIUM',
      data: { missed: missedWorkouts, planned: plannedWorkoutCount, completed: completedWorkoutCount },
    });
  }

  // Rule 6: Injury risk (active minutes >200% of plan)
  if (plannedActiveMinutes > 0 && last3Aggregates.length > 0) {
    const latestActive = last3Aggregates[last3Aggregates.length - 1].activeMinutes;
    if (latestActive > plannedActiveMinutes * 2) {
      deviations.push({
        type: 'INJURY_RISK',
        metric: 'active_minutes',
        message: `Activity level (${Math.round(latestActive)} min) is more than double the plan target. Risk of overtraining.`,
        severity: 'HIGH',
        data: { actual: latestActive, planned: plannedActiveMinutes },
      });
    }
  }

  return deviations;
}

// ──────────────────────────────────────────────
// DB Orchestrators
// ──────────────────────────────────────────────

export async function computeAdherenceForDate(
  userId: string,
  planId: string,
  date: Date,
): Promise<{ result: DailyAdherenceResult; deviations: Deviation[] }> {
  // Get daily aggregate
  const aggregate = await prisma.dailyAggregate.findUnique({
    where: { userId_date: { userId, date } },
  });

  // Get plan day with workouts
  const planDay = await prisma.planDay.findUnique({
    where: { planId_date: { planId, date } },
    include: { planWorkouts: true },
  });

  // Count completed workout sessions for this date
  const nextDate = new Date(date);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const workoutSessions = await prisma.workoutSession.findMany({
    where: { userId, startTime: { gte: date, lt: nextDate } },
  });

  const result = calculateDailyAdherence({
    actualSteps: aggregate?.totalSteps ?? 0,
    targetSteps: planDay?.stepTarget ?? 0,
    actualSleepHours: aggregate?.sleepHours ?? 0,
    targetSleepHours: planDay?.sleepTargetHours ?? 0,
    actualCalories: aggregate?.calories ?? 0,
    targetCalories: planDay?.calorieTarget ?? 0,
    completedWorkouts: workoutSessions.length,
    plannedWorkouts: planDay?.planWorkouts.length ?? 0,
  });

  // Get recent scores and aggregates for deviation detection
  const threeDaysAgo = new Date(date);
  threeDaysAgo.setUTCDate(threeDaysAgo.getUTCDate() - 3);

  const [recentScores, recentAggregates] = await Promise.all([
    prisma.planAdherenceScore.findMany({
      where: { userId, planId, date: { gte: threeDaysAgo, lt: date } },
      orderBy: { date: 'asc' },
    }),
    prisma.dailyAggregate.findMany({
      where: { userId, date: { gte: threeDaysAgo, lte: date } },
      orderBy: { date: 'asc' },
    }),
  ]);

  // Calculate baseline resting HR from last 14 days
  const fourteenDaysAgo = new Date(date);
  fourteenDaysAgo.setUTCDate(fourteenDaysAgo.getUTCDate() - 14);
  const hrAggregates = await prisma.dailyAggregate.findMany({
    where: { userId, date: { gte: fourteenDaysAgo, lt: date }, minHr: { not: null } },
    select: { minHr: true },
  });
  const baselineRestingHr = hrAggregates.length > 0
    ? Math.round(hrAggregates.reduce((sum, a) => sum + a.minHr!, 0) / hrAggregates.length)
    : null;

  // Planned active minutes for today
  const plannedActiveMinutes = (planDay?.planWorkouts ?? []).reduce(
    (sum, w) => sum + w.durationMinutes,
    0,
  );

  // Recent planned workouts count (last 2 days)
  const twoDaysAgo = new Date(date);
  twoDaysAgo.setUTCDate(twoDaysAgo.getUTCDate() - 2);
  const recentPlanDays = await prisma.planDay.findMany({
    where: { planId, date: { gte: twoDaysAgo, lt: date } },
    include: { planWorkouts: true },
  });
  const recentPlannedCount = recentPlanDays.reduce((sum, d) => sum + d.planWorkouts.length, 0);
  const recentCompletedSessions = await prisma.workoutSession.count({
    where: { userId, startTime: { gte: twoDaysAgo, lt: date } },
  });

  const deviations = detectDeviations(
    recentScores,
    recentAggregates,
    baselineRestingHr,
    recentCompletedSessions,
    recentPlannedCount,
    plannedActiveMinutes,
  );

  return { result, deviations };
}

export async function upsertAdherenceScore(
  userId: string,
  planId: string,
  date: Date,
  result: DailyAdherenceResult,
  deviations: Deviation[],
): Promise<void> {
  await prisma.planAdherenceScore.upsert({
    where: { userId_planId_date: { userId, planId, date } },
    update: {
      stepAdherence: result.stepAdherence,
      sleepAdherence: result.sleepAdherence,
      calorieAdherence: result.calorieAdherence,
      workoutAdherence: result.workoutAdherence,
      overallAdherence: result.overallAdherence,
      deviations: deviations as unknown as Record<string, unknown>[],
    },
    create: {
      userId,
      planId,
      date,
      stepAdherence: result.stepAdherence,
      sleepAdherence: result.sleepAdherence,
      calorieAdherence: result.calorieAdherence,
      workoutAdherence: result.workoutAdherence,
      overallAdherence: result.overallAdherence,
      deviations: deviations as unknown as Record<string, unknown>[],
    },
  });
}
