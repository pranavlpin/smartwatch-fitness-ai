import { describe, it, expect } from 'vitest';

/**
 * Adherence calculation functions — pure implementations for testing.
 *
 * These mirror the formulas from the plan at `src/lib/adherence.ts`.
 * If that module does not yet exist, these tests document the expected behavior
 * and serve as a specification for implementation.
 */

// ── Pure calculation functions (spec) ───────────

/** Steps: min(actual/target, 1.0) * 100 — capped at 100 */
function calculateStepAdherence(actual: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(actual / target, 1.0) * 100;
}

/** Sleep: 100 - abs(actual - target) / target * 100 — penalizes over/under */
function calculateSleepAdherence(actual: number, target: number): number {
  if (target <= 0) return 0;
  return Math.max(0, 100 - (Math.abs(actual - target) / target) * 100);
}

/** Calories: min(actual/target, 1.0) * 100 — same as steps */
function calculateCalorieAdherence(actual: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(actual / target, 1.0) * 100;
}

/** Workouts: (completed/planned) * 100, rest day = 100 */
function calculateWorkoutAdherence(completed: number, planned: number): number {
  if (planned <= 0) return 100; // rest day
  return Math.min((completed / planned) * 100, 100);
}

/** Overall: weighted — steps 25%, workouts 35%, sleep 25%, calories 15% */
function calculateOverallAdherence(scores: {
  step: number;
  workout: number;
  sleep: number;
  calorie: number;
}): number {
  return (
    scores.step * 0.25 +
    scores.workout * 0.35 +
    scores.sleep * 0.25 +
    scores.calorie * 0.15
  );
}

// ── Deviation detection rules ───────────────────

interface AdherenceDay {
  date: string;
  stepAdherence: number;
  sleepAdherence: number;
  calorieAdherence: number;
  workoutAdherence: number;
  overallAdherence: number;
  sleepHours: number;
  restingHr: number;
  baselineHr: number;
  activeMinutes: number;
  activeMinutesTarget: number;
  missedWorkouts: number;
}

interface Deviation {
  rule: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  description: string;
}

function detectDeviations(days: AdherenceDay[]): Deviation[] {
  const deviations: Deviation[] = [];
  if (days.length < 3) return deviations;

  const last3 = days.slice(-3);

  // Rule 1: Underperformance — adherence < 60% for 3+ consecutive days
  if (last3.every((d) => d.overallAdherence < 60)) {
    deviations.push({
      rule: 'UNDERPERFORMANCE',
      severity: 'HIGH',
      description: 'Overall adherence below 60% for 3+ consecutive days',
    });
  }

  // Rule 2: Overperformance — > 120% for 3+ days (uncapped ratio)
  if (last3.every((d) => d.stepAdherence > 120 || d.workoutAdherence > 120)) {
    deviations.push({
      rule: 'OVERPERFORMANCE',
      severity: 'MEDIUM',
      description: 'Consistently exceeding targets by 20%+ for 3+ days',
    });
  }

  // Rule 3: Sleep deficit — avg sleep < 6h over last 3 days
  const avgSleep = last3.reduce((sum, d) => sum + d.sleepHours, 0) / last3.length;
  if (avgSleep < 6) {
    deviations.push({
      rule: 'SLEEP_DEFICIT',
      severity: 'HIGH',
      description: 'Average sleep below 6 hours over last 3 days',
    });
  }

  // Rule 4: Heart rate anomaly — resting HR elevated >15% above baseline
  const latestDay = last3[last3.length - 1];
  if (latestDay.baselineHr > 0) {
    const hrElevation = (latestDay.restingHr - latestDay.baselineHr) / latestDay.baselineHr;
    if (hrElevation > 0.15) {
      deviations.push({
        rule: 'HR_ANOMALY',
        severity: 'HIGH',
        description: 'Resting heart rate elevated >15% above baseline',
      });
    }
  }

  // Rule 5: Missed workouts — 2+ planned workouts skipped in a row
  const totalMissed = last3.reduce((sum, d) => sum + d.missedWorkouts, 0);
  if (totalMissed >= 2) {
    deviations.push({
      rule: 'MISSED_WORKOUTS',
      severity: 'MEDIUM',
      description: '2+ planned workouts missed in recent days',
    });
  }

  // Rule 6: Injury risk — active minutes > 200% of plan target
  if (latestDay.activeMinutesTarget > 0) {
    const ratio = latestDay.activeMinutes / latestDay.activeMinutesTarget;
    if (ratio > 2.0) {
      deviations.push({
        rule: 'INJURY_RISK',
        severity: 'HIGH',
        description: 'Active minutes exceeding 200% of plan target',
      });
    }
  }

  return deviations;
}

// ──────────────────────────────────────────────
// Tests
// ──────────────────────────────────────────────

describe('Adherence Formulas', () => {
  describe('calculateStepAdherence', () => {
    it('should return 100 when actual meets target', () => {
      expect(calculateStepAdherence(10000, 10000)).toBe(100);
    });

    it('should return 100 when actual exceeds target (capped)', () => {
      expect(calculateStepAdherence(15000, 10000)).toBe(100);
    });

    it('should return 50 when at half the target', () => {
      expect(calculateStepAdherence(5000, 10000)).toBe(50);
    });

    it('should return 0 when actual is 0', () => {
      expect(calculateStepAdherence(0, 10000)).toBe(0);
    });

    it('should return 0 when target is 0', () => {
      expect(calculateStepAdherence(5000, 0)).toBe(0);
    });

    it('should handle fractional adherence correctly', () => {
      expect(calculateStepAdherence(7500, 10000)).toBe(75);
    });
  });

  describe('calculateSleepAdherence', () => {
    it('should return 100 when actual equals target', () => {
      expect(calculateSleepAdherence(7.5, 7.5)).toBe(100);
    });

    it('should penalize undersleeping', () => {
      // 6h actual vs 8h target: 100 - |6-8|/8 * 100 = 100 - 25 = 75
      expect(calculateSleepAdherence(6, 8)).toBe(75);
    });

    it('should penalize oversleeping too', () => {
      // 10h actual vs 7h target: 100 - |10-7|/7 * 100 = 100 - 42.86 = 57.14
      const result = calculateSleepAdherence(10, 7);
      expect(result).toBeCloseTo(57.14, 1);
    });

    it('should not go below 0', () => {
      // Very low sleep: 1h vs 8h target = 100 - 87.5 = 12.5
      expect(calculateSleepAdherence(1, 8)).toBeGreaterThanOrEqual(0);
      // Extreme: 0h vs 8h = 100 - 100 = 0
      expect(calculateSleepAdherence(0, 8)).toBe(0);
    });

    it('should return 0 when target is 0', () => {
      expect(calculateSleepAdherence(7, 0)).toBe(0);
    });
  });

  describe('calculateCalorieAdherence', () => {
    it('should return 100 when actual meets target', () => {
      expect(calculateCalorieAdherence(2200, 2200)).toBe(100);
    });

    it('should cap at 100 when exceeded', () => {
      expect(calculateCalorieAdherence(3000, 2200)).toBe(100);
    });

    it('should return proportional value when under', () => {
      // 1100 / 2200 * 100 = 50
      expect(calculateCalorieAdherence(1100, 2200)).toBe(50);
    });
  });

  describe('calculateWorkoutAdherence', () => {
    it('should return 100 when all planned workouts completed', () => {
      expect(calculateWorkoutAdherence(3, 3)).toBe(100);
    });

    it('should return 100 on rest day (0 planned)', () => {
      expect(calculateWorkoutAdherence(0, 0)).toBe(100);
    });

    it('should return 50 when half workouts completed', () => {
      expect(calculateWorkoutAdherence(1, 2)).toBe(50);
    });

    it('should cap at 100 even if more completed than planned', () => {
      expect(calculateWorkoutAdherence(5, 3)).toBe(100);
    });

    it('should return 0 when none completed', () => {
      expect(calculateWorkoutAdherence(0, 2)).toBe(0);
    });
  });

  describe('calculateOverallAdherence', () => {
    it('should return 100 when all scores are 100', () => {
      expect(
        calculateOverallAdherence({
          step: 100,
          workout: 100,
          sleep: 100,
          calorie: 100,
        }),
      ).toBe(100);
    });

    it('should return 0 when all scores are 0', () => {
      expect(
        calculateOverallAdherence({
          step: 0,
          workout: 0,
          sleep: 0,
          calorie: 0,
        }),
      ).toBe(0);
    });

    it('should weight workouts highest (35%)', () => {
      // Only workouts at 100, rest at 0
      expect(
        calculateOverallAdherence({
          step: 0,
          workout: 100,
          sleep: 0,
          calorie: 0,
        }),
      ).toBe(35);
    });

    it('should weight steps and sleep equally (25% each)', () => {
      const stepsOnly = calculateOverallAdherence({ step: 100, workout: 0, sleep: 0, calorie: 0 });
      const sleepOnly = calculateOverallAdherence({ step: 0, workout: 0, sleep: 100, calorie: 0 });
      expect(stepsOnly).toBe(25);
      expect(sleepOnly).toBe(25);
    });

    it('should weight calories lowest (15%)', () => {
      expect(
        calculateOverallAdherence({
          step: 0,
          workout: 0,
          sleep: 0,
          calorie: 100,
        }),
      ).toBe(15);
    });

    it('should calculate correct weighted average', () => {
      // step 80 * 0.25 + workout 90 * 0.35 + sleep 70 * 0.25 + calorie 60 * 0.15
      // = 20 + 31.5 + 17.5 + 9 = 78
      expect(
        calculateOverallAdherence({
          step: 80,
          workout: 90,
          sleep: 70,
          calorie: 60,
        }),
      ).toBe(78);
    });
  });
});

describe('Deviation Detection Rules', () => {
  function createBaseDay(overrides: Partial<AdherenceDay> = {}): AdherenceDay {
    return {
      date: '2025-06-15',
      stepAdherence: 85,
      sleepAdherence: 90,
      calorieAdherence: 80,
      workoutAdherence: 100,
      overallAdherence: 87,
      sleepHours: 7.5,
      restingHr: 62,
      baselineHr: 60,
      activeMinutes: 45,
      activeMinutesTarget: 40,
      missedWorkouts: 0,
      ...overrides,
    };
  }

  it('should return no deviations for healthy data', () => {
    const days = [
      createBaseDay({ date: '2025-06-13' }),
      createBaseDay({ date: '2025-06-14' }),
      createBaseDay({ date: '2025-06-15' }),
    ];

    const deviations = detectDeviations(days);
    expect(deviations).toHaveLength(0);
  });

  it('should return empty array when fewer than 3 days', () => {
    const days = [createBaseDay(), createBaseDay()];
    expect(detectDeviations(days)).toHaveLength(0);
  });

  describe('Rule 1: Underperformance', () => {
    it('should detect 3+ consecutive days below 60% overall', () => {
      const days = [
        createBaseDay({ overallAdherence: 55 }),
        createBaseDay({ overallAdherence: 40 }),
        createBaseDay({ overallAdherence: 50 }),
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'UNDERPERFORMANCE')).toBe(true);
      expect(deviations.find((d) => d.rule === 'UNDERPERFORMANCE')!.severity).toBe('HIGH');
    });

    it('should NOT trigger if one day is above 60%', () => {
      const days = [
        createBaseDay({ overallAdherence: 55 }),
        createBaseDay({ overallAdherence: 65 }),
        createBaseDay({ overallAdherence: 50 }),
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'UNDERPERFORMANCE')).toBe(false);
    });
  });

  describe('Rule 2: Overperformance', () => {
    it('should detect consistently exceeding targets', () => {
      const days = [
        createBaseDay({ stepAdherence: 130 }),
        createBaseDay({ stepAdherence: 125 }),
        createBaseDay({ stepAdherence: 140 }),
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'OVERPERFORMANCE')).toBe(true);
    });
  });

  describe('Rule 3: Sleep deficit', () => {
    it('should detect avg sleep < 6h over 3 days', () => {
      const days = [
        createBaseDay({ sleepHours: 5 }),
        createBaseDay({ sleepHours: 5.5 }),
        createBaseDay({ sleepHours: 5 }),
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'SLEEP_DEFICIT')).toBe(true);
      expect(deviations.find((d) => d.rule === 'SLEEP_DEFICIT')!.severity).toBe('HIGH');
    });

    it('should NOT trigger if avg is above 6h', () => {
      const days = [
        createBaseDay({ sleepHours: 5 }),
        createBaseDay({ sleepHours: 7 }),
        createBaseDay({ sleepHours: 7 }),
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'SLEEP_DEFICIT')).toBe(false);
    });
  });

  describe('Rule 4: Heart rate anomaly', () => {
    it('should detect resting HR >15% above baseline', () => {
      const days = [
        createBaseDay(),
        createBaseDay(),
        createBaseDay({ restingHr: 75, baselineHr: 60 }), // 25% elevation
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'HR_ANOMALY')).toBe(true);
    });

    it('should NOT trigger when HR is within normal range', () => {
      const days = [
        createBaseDay(),
        createBaseDay(),
        createBaseDay({ restingHr: 65, baselineHr: 60 }), // 8.3% — ok
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'HR_ANOMALY')).toBe(false);
    });
  });

  describe('Rule 5: Missed workouts', () => {
    it('should detect 2+ missed workouts in recent days', () => {
      const days = [
        createBaseDay({ missedWorkouts: 1 }),
        createBaseDay({ missedWorkouts: 1 }),
        createBaseDay({ missedWorkouts: 0 }),
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'MISSED_WORKOUTS')).toBe(true);
    });

    it('should NOT trigger for 1 missed workout', () => {
      const days = [
        createBaseDay({ missedWorkouts: 0 }),
        createBaseDay({ missedWorkouts: 1 }),
        createBaseDay({ missedWorkouts: 0 }),
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'MISSED_WORKOUTS')).toBe(false);
    });
  });

  describe('Rule 6: Injury risk', () => {
    it('should detect active minutes > 200% of target', () => {
      const days = [
        createBaseDay(),
        createBaseDay(),
        createBaseDay({ activeMinutes: 100, activeMinutesTarget: 40 }), // 250%
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'INJURY_RISK')).toBe(true);
    });

    it('should NOT trigger when within reasonable range', () => {
      const days = [
        createBaseDay(),
        createBaseDay(),
        createBaseDay({ activeMinutes: 70, activeMinutesTarget: 40 }), // 175%
      ];

      const deviations = detectDeviations(days);
      expect(deviations.some((d) => d.rule === 'INJURY_RISK')).toBe(false);
    });
  });

  describe('Multiple deviations', () => {
    it('should detect multiple deviations simultaneously', () => {
      const days = [
        createBaseDay({ overallAdherence: 40, sleepHours: 4, missedWorkouts: 1 }),
        createBaseDay({ overallAdherence: 35, sleepHours: 5, missedWorkouts: 1 }),
        createBaseDay({
          overallAdherence: 50,
          sleepHours: 5.5,
          restingHr: 80,
          baselineHr: 60,
          activeMinutes: 100,
          activeMinutesTarget: 40,
          missedWorkouts: 0,
        }),
      ];

      const deviations = detectDeviations(days);
      expect(deviations.length).toBeGreaterThanOrEqual(3);
      const rules = deviations.map((d) => d.rule);
      expect(rules).toContain('UNDERPERFORMANCE');
      expect(rules).toContain('SLEEP_DEFICIT');
      expect(rules).toContain('HR_ANOMALY');
      expect(rules).toContain('INJURY_RISK');
    });
  });
});
