export interface MockHealthMetric {
  id: string;
  userId: string;
  deviceId: string | null;
  timestamp: Date;
  steps: number;
  heartRate: number | null;
  calories: number;
  distanceM: number;
  activeMinutes: number;
  floorsClimbed: number;
  stressScore: number | null;
  spo2: number | null;
  skinTemperature: number | null;
  batteryLevel: number | null;
  createdAt: Date;
}

export interface MockDailyAggregate {
  id: string;
  userId: string;
  date: Date;
  totalSteps: number;
  avgHr: number | null;
  maxHr: number | null;
  minHr: number | null;
  sleepHours: number;
  activeMinutes: number;
  calories: number;
  createdAt: Date;
}

let metricCounter = 0;
let aggregateCounter = 0;

/**
 * Create a single mock health metric record.
 */
export function createMockHealthMetric(overrides: Partial<MockHealthMetric> = {}): MockHealthMetric {
  metricCounter++;
  return {
    id: `metric-${metricCounter}`,
    userId: 'user-1',
    deviceId: null,
    timestamp: new Date(`2025-06-15T${String(Math.floor(metricCounter / 12)).padStart(2, '0')}:${String((metricCounter % 12) * 5).padStart(2, '0')}:00Z`),
    steps: Math.floor(Math.random() * 200),
    heartRate: 60 + Math.floor(Math.random() * 40),
    calories: Math.random() * 50,
    distanceM: Math.random() * 500,
    activeMinutes: Math.random() * 5,
    floorsClimbed: Math.floor(Math.random() * 2),
    stressScore: null,
    spo2: null,
    skinTemperature: null,
    batteryLevel: null,
    createdAt: new Date(),
    ...overrides,
  };
}

/**
 * Create a batch of health metrics for sync testing.
 */
export function createHealthSyncPayload(
  count: number,
  overrides: Record<string, unknown> = {},
): { deviceId?: string; metrics: Array<Record<string, unknown>> } {
  const baseTime = new Date('2025-06-15T08:00:00Z');
  const metrics = Array.from({ length: count }, (_, i) => ({
    timestamp: new Date(baseTime.getTime() + i * 5 * 60 * 1000).toISOString(),
    steps: 100 + i * 10,
    heartRate: 65 + Math.floor(Math.random() * 30),
    calories: 5 + Math.random() * 20,
    distanceM: 50 + Math.random() * 200,
    activeMinutes: Math.random() * 5,
    floorsClimbed: 0,
    ...overrides,
  }));

  return { metrics };
}

/**
 * Create a mock daily aggregate.
 */
export function createMockDailyAggregate(overrides: Partial<MockDailyAggregate> = {}): MockDailyAggregate {
  aggregateCounter++;
  return {
    id: `agg-${aggregateCounter}`,
    userId: 'user-1',
    date: new Date('2025-06-15'),
    totalSteps: 8500,
    avgHr: 72,
    maxHr: 145,
    minHr: 55,
    sleepHours: 7.5,
    activeMinutes: 45,
    calories: 2200,
    createdAt: new Date(),
    ...overrides,
  };
}

/**
 * Create a week of daily aggregates.
 */
export function createWeekOfAggregates(
  userId: string,
  startDate: Date,
  overrides: Partial<MockDailyAggregate> = {},
): MockDailyAggregate[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(startDate);
    date.setUTCDate(date.getUTCDate() + i);
    return createMockDailyAggregate({
      userId,
      date,
      totalSteps: 7000 + Math.floor(Math.random() * 4000),
      sleepHours: 6 + Math.random() * 3,
      activeMinutes: 20 + Math.random() * 60,
      calories: 1800 + Math.random() * 800,
      ...overrides,
    });
  });
}
