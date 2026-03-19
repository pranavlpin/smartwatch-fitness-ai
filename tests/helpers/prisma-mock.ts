import { vi } from 'vitest';

/** Type for a deeply-mocked Prisma model delegate */
type MockModelDelegate = {
  findUnique: ReturnType<typeof vi.fn>;
  findFirst: ReturnType<typeof vi.fn>;
  findMany: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  updateMany: ReturnType<typeof vi.fn>;
  upsert: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  deleteMany: ReturnType<typeof vi.fn>;
  count: ReturnType<typeof vi.fn>;
  aggregate: ReturnType<typeof vi.fn>;
};

function createMockModelDelegate(): MockModelDelegate {
  return {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
    count: vi.fn(),
    aggregate: vi.fn(),
  };
}

export interface MockPrismaClient {
  user: MockModelDelegate;
  device: MockModelDelegate;
  rawHealthMetric: MockModelDelegate;
  sleepSession: MockModelDelegate;
  workoutType: MockModelDelegate;
  workoutSession: MockModelDelegate;
  fitnessPlan: MockModelDelegate;
  planDay: MockModelDelegate;
  planWorkout: MockModelDelegate;
  dailyAggregate: MockModelDelegate;
  goalCompletion: MockModelDelegate;
  aiDailySummary: MockModelDelegate;
  aiPlanAdjustment: MockModelDelegate;
  planReminder: MockModelDelegate;
  planAdherenceScore: MockModelDelegate;
  $transaction: ReturnType<typeof vi.fn>;
  $connect: ReturnType<typeof vi.fn>;
  $disconnect: ReturnType<typeof vi.fn>;
}

/**
 * Create a deep mock of the Prisma client with all 15 models.
 */
export function createMockPrismaClient(): MockPrismaClient {
  return {
    user: createMockModelDelegate(),
    device: createMockModelDelegate(),
    rawHealthMetric: createMockModelDelegate(),
    sleepSession: createMockModelDelegate(),
    workoutType: createMockModelDelegate(),
    workoutSession: createMockModelDelegate(),
    fitnessPlan: createMockModelDelegate(),
    planDay: createMockModelDelegate(),
    planWorkout: createMockModelDelegate(),
    dailyAggregate: createMockModelDelegate(),
    goalCompletion: createMockModelDelegate(),
    aiDailySummary: createMockModelDelegate(),
    aiPlanAdjustment: createMockModelDelegate(),
    planReminder: createMockModelDelegate(),
    planAdherenceScore: createMockModelDelegate(),
    $transaction: vi.fn((fn: (tx: MockPrismaClient) => Promise<unknown>) => {
      // By default, $transaction passes the mock client itself as the tx arg
      const self = createMockPrismaClient();
      return fn(self);
    }),
    $connect: vi.fn(),
    $disconnect: vi.fn(),
  };
}

/**
 * Set up the Prisma mock for vi.mock('@/lib/db').
 * Call this at the top of test files that need Prisma mocking.
 * Returns the mock client for setting up return values.
 */
export function setupPrismaMock(): MockPrismaClient {
  const mockPrisma = createMockPrismaClient();

  vi.mock('@/lib/db', () => ({
    prisma: mockPrisma,
  }));

  return mockPrisma;
}
