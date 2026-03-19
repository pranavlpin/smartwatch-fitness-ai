import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/prisma-mock';
import { createMockDailyAggregate, createWeekOfAggregates, createMockHealthMetric } from '../factories/health-factory';
import { createMockPlan, createMockPlanDay, createMockPlanWorkout } from '../factories/plan-factory';
import { signAccessToken } from '@/lib/auth';

// ── Mocks ───────────────────────────────────────
let mockPrisma: MockPrismaClient;

vi.mock('@/lib/db', () => {
  const client = createMockPrismaClient();
  mockPrisma = client;
  return { prisma: client };
});

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    set: vi.fn(),
    delete: vi.fn(),
    get: vi.fn(),
  })),
}));

// ── Helpers ─────────────────────────────────────
async function makeAuthenticatedGetRequest(
  path: string,
  userId: string = 'user-1',
): Promise<Response> {
  const token = await signAccessToken({ userId, email: 'test@test.com' });
  const req = new NextRequest(new URL(`http://localhost:3000${path}`), {
    method: 'GET',
  });
  req.cookies.set('access_token', token);
  return req as unknown as Response;
}

// ── Tests: Dashboard Today ──────────────────────
describe('Dashboard Today — GET /api/dashboard/today', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return today data with aggregate, goals, AI summary, and workouts', async () => {
    const { GET } = await import('@/app/api/dashboard/today/route');
    const token = await signAccessToken({ userId: 'user-1', email: 'test@test.com' });

    const todayAgg = createMockDailyAggregate({ userId: 'user-1' });
    const yesterdayAgg = createMockDailyAggregate({ userId: 'user-1', totalSteps: 7000 });

    mockPrisma.dailyAggregate.findUnique
      .mockResolvedValueOnce(todayAgg) // today
      .mockResolvedValueOnce(yesterdayAgg); // yesterday

    mockPrisma.goalCompletion.findUnique.mockResolvedValue({
      id: 'gc-1',
      userId: 'user-1',
      stepGoalMet: true,
      sleepGoalMet: false,
      workoutGoalMet: true,
    });

    mockPrisma.aiDailySummary.findUnique.mockResolvedValue({
      id: 'summary-1',
      aiSummary: 'Great day!',
      recoveryScore: 85,
      fatigueScore: 20,
    });

    const planDay = createMockPlanDay();
    planDay.planWorkouts = [createMockPlanWorkout()];
    const plan = createMockPlan({ userId: 'user-1' });

    mockPrisma.fitnessPlan.findFirst.mockResolvedValue({
      ...plan,
      planDays: [planDay],
    });

    const req = new NextRequest(new URL('http://localhost:3000/api/dashboard/today'));
    req.cookies.set('access_token', token);

    const response = await GET(req);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.today).toBeDefined();
    expect(body.today.totalSteps).toBe(todayAgg.totalSteps);
    expect(body.yesterday).toBeDefined();
    expect(body.goalCompletion).toBeDefined();
    expect(body.aiSummary).toBeDefined();
    expect(body.todayWorkouts).toBeDefined();
  });

  it('should return null today when no aggregate exists and no raw metrics', async () => {
    const { GET } = await import('@/app/api/dashboard/today/route');
    const token = await signAccessToken({ userId: 'user-1', email: 'test@test.com' });

    mockPrisma.dailyAggregate.findUnique.mockResolvedValue(null);
    mockPrisma.rawHealthMetric.findMany.mockResolvedValue([]);
    mockPrisma.goalCompletion.findUnique.mockResolvedValue(null);
    mockPrisma.aiDailySummary.findUnique.mockResolvedValue(null);
    mockPrisma.fitnessPlan.findFirst.mockResolvedValue(null);

    const req = new NextRequest(new URL('http://localhost:3000/api/dashboard/today'));
    req.cookies.set('access_token', token);

    const response = await GET(req);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.today).toBeNull();
    expect(body.goalCompletion).toBeNull();
    expect(body.aiSummary).toBeNull();
  });

  it('should compute fallback aggregate from raw metrics when no aggregate exists', async () => {
    const { GET } = await import('@/app/api/dashboard/today/route');
    const token = await signAccessToken({ userId: 'user-1', email: 'test@test.com' });

    // No pre-computed aggregate
    mockPrisma.dailyAggregate.findUnique
      .mockResolvedValueOnce(null) // today
      .mockResolvedValueOnce(null); // yesterday

    // But raw metrics exist
    const rawMetrics = [
      createMockHealthMetric({ steps: 3000, heartRate: 70, calories: 500, activeMinutes: 15 }),
      createMockHealthMetric({ steps: 5000, heartRate: 85, calories: 700, activeMinutes: 30 }),
    ];
    mockPrisma.rawHealthMetric.findMany.mockResolvedValue(rawMetrics);
    mockPrisma.goalCompletion.findUnique.mockResolvedValue(null);
    mockPrisma.aiDailySummary.findUnique.mockResolvedValue(null);
    mockPrisma.fitnessPlan.findFirst.mockResolvedValue(null);

    const req = new NextRequest(new URL('http://localhost:3000/api/dashboard/today'));
    req.cookies.set('access_token', token);

    const response = await GET(req);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.today).toBeDefined();
    expect(body.today.totalSteps).toBe(8000); // 3000 + 5000
    expect(body.today.avgHr).toBe(78); // avg of 70 and 85
    expect(body.today.id).toBe('computed');
  });

  it('should return 401 when unauthenticated', async () => {
    const { GET } = await import('@/app/api/dashboard/today/route');

    const req = new NextRequest(new URL('http://localhost:3000/api/dashboard/today'));

    const response = await GET(req);
    expect(response.status).toBe(401);
  });
});

// ── Tests: Dashboard Week ───────────────────────
describe('Dashboard Week — GET /api/dashboard/week', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return weekly aggregates with deltas', async () => {
    const { GET } = await import('@/app/api/dashboard/week/route');
    const token = await signAccessToken({ userId: 'user-1', email: 'test@test.com' });

    const thisWeek = createWeekOfAggregates('user-1', new Date('2025-06-09'));
    const lastWeek = createWeekOfAggregates('user-1', new Date('2025-06-02'), {
      totalSteps: 6000,
      calories: 1800,
      sleepHours: 6.5,
    });

    mockPrisma.dailyAggregate.findMany
      .mockResolvedValueOnce(thisWeek) // this week
      .mockResolvedValueOnce(lastWeek); // last week

    mockPrisma.goalCompletion.findMany.mockResolvedValue([]);

    const req = new NextRequest(new URL('http://localhost:3000/api/dashboard/week'));
    req.cookies.set('access_token', token);

    const response = await GET(req);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.dailyAggregates).toHaveLength(7);
    expect(body.thisWeekTotals).toBeDefined();
    expect(body.thisWeekTotals.totalSteps).toBeGreaterThan(0);
    expect(body.lastWeekTotals).toBeDefined();
    expect(body.deltas).toBeDefined();
    expect(body.deltas.steps).toBeDefined();
  });

  it('should handle empty week with null deltas', async () => {
    const { GET } = await import('@/app/api/dashboard/week/route');
    const token = await signAccessToken({ userId: 'user-1', email: 'test@test.com' });

    mockPrisma.dailyAggregate.findMany
      .mockResolvedValueOnce([]) // no data this week
      .mockResolvedValueOnce([]); // no data last week

    mockPrisma.goalCompletion.findMany.mockResolvedValue([]);

    const req = new NextRequest(new URL('http://localhost:3000/api/dashboard/week'));
    req.cookies.set('access_token', token);

    const response = await GET(req);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.dailyAggregates).toHaveLength(0);
    expect(body.thisWeekTotals.totalSteps).toBe(0);
    expect(body.deltas.steps).toBeNull();
  });

  it('should calculate positive deltas when this week outperforms last', async () => {
    const { GET } = await import('@/app/api/dashboard/week/route');
    const token = await signAccessToken({ userId: 'user-1', email: 'test@test.com' });

    // This week: 10k steps/day, Last week: 5k steps/day
    const thisWeek = createWeekOfAggregates('user-1', new Date('2025-06-09'), {
      totalSteps: 10000,
      calories: 2500,
      sleepHours: 8,
    });
    const lastWeek = createWeekOfAggregates('user-1', new Date('2025-06-02'), {
      totalSteps: 5000,
      calories: 2000,
      sleepHours: 7,
    });

    mockPrisma.dailyAggregate.findMany
      .mockResolvedValueOnce(thisWeek)
      .mockResolvedValueOnce(lastWeek);
    mockPrisma.goalCompletion.findMany.mockResolvedValue([]);

    const req = new NextRequest(new URL('http://localhost:3000/api/dashboard/week'));
    req.cookies.set('access_token', token);

    const response = await GET(req);
    const body = await response.json();

    // Steps: (70000 - 35000) / 35000 * 100 = 100%
    expect(body.deltas.steps).toBe(100);
  });

  it('should return 401 when unauthenticated', async () => {
    const { GET } = await import('@/app/api/dashboard/week/route');

    const req = new NextRequest(new URL('http://localhost:3000/api/dashboard/week'));

    const response = await GET(req);
    expect(response.status).toBe(401);
  });
});
