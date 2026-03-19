export interface MockFitnessPlan {
  id: string;
  userId: string;
  planName: string;
  startDate: Date;
  endDate: Date;
  aiPrompt: string | null;
  planJson: unknown;
  status: string;
  createdAt: Date;
  planDays?: MockPlanDay[];
}

export interface MockPlanDay {
  id: string;
  planId: string;
  date: Date;
  stepTarget: number;
  sleepTargetHours: number;
  calorieTarget: number;
  recoveryScoreTarget: number | null;
  createdAt: Date;
  planWorkouts?: MockPlanWorkout[];
}

export interface MockPlanWorkout {
  id: string;
  planDayId: string;
  workoutTypeId: string | null;
  durationMinutes: number;
  intensity: string;
  targetHrZone: string | null;
  sets: number | null;
  reps: number | null;
  notes: string | null;
  orderIndex: number;
  createdAt: Date;
  workoutType?: { id: string; name: string; category: string } | null;
}

export interface MockAdherenceScore {
  id: string;
  userId: string;
  planId: string;
  date: Date;
  stepAdherence: number;
  sleepAdherence: number;
  calorieAdherence: number;
  workoutAdherence: number;
  overallAdherence: number;
  deviations: unknown[];
  createdAt: Date;
}

let planCounter = 0;
let dayCounter = 0;
let workoutCounter = 0;
let adherenceCounter = 0;

/**
 * Create a mock fitness plan.
 */
export function createMockPlan(overrides: Partial<MockFitnessPlan> = {}): MockFitnessPlan {
  planCounter++;
  const startDate = new Date('2025-06-15');
  const endDate = new Date('2025-06-28');

  return {
    id: `plan-${planCounter}`,
    userId: 'user-1',
    planName: `Test Plan ${planCounter}`,
    startDate,
    endDate,
    aiPrompt: 'Build muscle and lose fat',
    planJson: null,
    status: 'ACTIVE',
    createdAt: new Date(),
    ...overrides,
  };
}

/**
 * Create a mock plan day.
 */
export function createMockPlanDay(overrides: Partial<MockPlanDay> = {}): MockPlanDay {
  dayCounter++;
  return {
    id: `day-${dayCounter}`,
    planId: 'plan-1',
    date: new Date('2025-06-15'),
    stepTarget: 10000,
    sleepTargetHours: 7.5,
    calorieTarget: 2200,
    recoveryScoreTarget: null,
    createdAt: new Date(),
    ...overrides,
  };
}

/**
 * Create a mock plan workout.
 */
export function createMockPlanWorkout(overrides: Partial<MockPlanWorkout> = {}): MockPlanWorkout {
  workoutCounter++;
  return {
    id: `workout-${workoutCounter}`,
    planDayId: 'day-1',
    workoutTypeId: 'wt-1',
    durationMinutes: 45,
    intensity: 'MEDIUM',
    targetHrZone: 'Zone 3',
    sets: null,
    reps: null,
    notes: 'Warm up for 5 minutes',
    orderIndex: 0,
    createdAt: new Date(),
    workoutType: { id: 'wt-1', name: 'Running', category: 'CARDIO' },
    ...overrides,
  };
}

/**
 * Create a complete mock plan with days and workouts.
 */
export function createMockPlanWithDays(
  durationDays: number = 7,
  overrides: Partial<MockFitnessPlan> = {},
): MockFitnessPlan {
  const plan = createMockPlan(overrides);
  const startDate = plan.startDate;

  plan.planDays = Array.from({ length: durationDays }, (_, i) => {
    const dayDate = new Date(startDate);
    dayDate.setUTCDate(dayDate.getUTCDate() + i);
    const isRestDay = i % 7 === 6; // Sunday rest

    const planDay = createMockPlanDay({
      planId: plan.id,
      date: dayDate,
      stepTarget: isRestDay ? 5000 : 10000,
      sleepTargetHours: 7.5,
      calorieTarget: isRestDay ? 1800 : 2200,
    });

    if (!isRestDay) {
      planDay.planWorkouts = [
        createMockPlanWorkout({
          planDayId: planDay.id,
          durationMinutes: 30 + i * 2,
          intensity: i < 3 ? 'LOW' : i < 5 ? 'MEDIUM' : 'HIGH',
        }),
      ];
    } else {
      planDay.planWorkouts = [];
    }

    return planDay;
  });

  return plan;
}

/**
 * Create a mock AI plan response (what OpenAI returns).
 */
export function createMockAiPlanResponse(durationDays: number = 7): Record<string, unknown> {
  return {
    planName: 'Progressive Fitness Plan',
    days: Array.from({ length: durationDays }, (_, i) => ({
      dayNumber: i + 1,
      restDay: i % 7 === 6,
      stepTarget: i % 7 === 6 ? 5000 : 10000,
      sleepTargetHours: 7.5,
      calorieTarget: 2200,
      workouts: i % 7 === 6
        ? []
        : [
            {
              workoutType: 'Running',
              category: 'CARDIO',
              durationMinutes: 30 + i * 2,
              intensity: i < 3 ? 'LOW' : 'MEDIUM',
              notes: 'Warm up for 5 minutes before starting',
            },
          ],
    })),
  };
}

/**
 * Create a mock adherence score.
 */
export function createMockAdherenceScore(overrides: Partial<MockAdherenceScore> = {}): MockAdherenceScore {
  adherenceCounter++;
  return {
    id: `adherence-${adherenceCounter}`,
    userId: 'user-1',
    planId: 'plan-1',
    date: new Date('2025-06-15'),
    stepAdherence: 85,
    sleepAdherence: 90,
    calorieAdherence: 78,
    workoutAdherence: 100,
    overallAdherence: 87.5,
    deviations: [],
    createdAt: new Date(),
    ...overrides,
  };
}
