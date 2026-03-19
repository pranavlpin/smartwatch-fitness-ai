import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/prisma-mock';
import { createMockUser } from '../factories/user-factory';
import { createMockAiPlanResponse, createMockPlan, createMockPlanDay, createMockPlanWorkout } from '../factories/plan-factory';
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

const mockGenerateFitnessPlan = vi.fn();
vi.mock('@/lib/ai', () => ({
  generateFitnessPlan: (...args: unknown[]) => mockGenerateFitnessPlan(...args),
}));

// ── Helpers ─────────────────────────────────────
async function makeAuthenticatedPlanRequest(
  body: unknown,
  userId: string = 'user-1',
): Promise<Response> {
  const { POST } = await import('@/app/api/plan/generate/route');
  const token = await signAccessToken({ userId, email: 'test@test.com' });

  const req = new NextRequest(new URL('http://localhost:3000/api/plan/generate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  req.cookies.set('access_token', token);

  return POST(req);
}

// ── Tests ───────────────────────────────────────
describe('Plan Generation — POST /api/plan/generate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should generate a plan and return 201 with complete plan data', async () => {
    const user = createMockUser({ id: 'user-1' });
    const aiPlan = createMockAiPlanResponse(7);
    const createdPlan = createMockPlan({ userId: 'user-1' });

    mockPrisma.user.findUnique.mockResolvedValue(user);
    mockPrisma.dailyAggregate.findMany.mockResolvedValue([]);
    mockPrisma.fitnessPlan.updateMany.mockResolvedValue({ count: 0 });
    mockGenerateFitnessPlan.mockResolvedValue(aiPlan);

    // Transaction mock: return the created plan
    mockPrisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      const txClient = createMockPrismaClient();
      txClient.fitnessPlan.create.mockResolvedValue(createdPlan);
      txClient.planDay.create.mockResolvedValue(createMockPlanDay());
      txClient.planWorkout.create.mockResolvedValue(createMockPlanWorkout());
      txClient.workoutType.findFirst.mockResolvedValue(null);
      return fn(txClient);
    });

    // Final fetch of complete plan
    const planDay = createMockPlanDay({ planId: createdPlan.id });
    planDay.planWorkouts = [createMockPlanWorkout()];
    mockPrisma.fitnessPlan.findUnique.mockResolvedValue({
      ...createdPlan,
      planDays: [planDay],
    });

    const response = await makeAuthenticatedPlanRequest({
      goal: 'Build muscle',
      durationDays: 7,
    });

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.planName).toBeDefined();
    expect(body.planDays).toBeDefined();
  });

  it('should cancel existing active plans before generating new one', async () => {
    const user = createMockUser({ id: 'user-1' });
    mockPrisma.user.findUnique.mockResolvedValue(user);
    mockPrisma.dailyAggregate.findMany.mockResolvedValue([]);
    mockPrisma.fitnessPlan.updateMany.mockResolvedValue({ count: 1 });
    mockGenerateFitnessPlan.mockResolvedValue(createMockAiPlanResponse(7));

    mockPrisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      const txClient = createMockPrismaClient();
      txClient.fitnessPlan.create.mockResolvedValue(createMockPlan());
      txClient.planDay.create.mockResolvedValue(createMockPlanDay());
      txClient.planWorkout.create.mockResolvedValue(createMockPlanWorkout());
      txClient.workoutType.findFirst.mockResolvedValue(null);
      return fn(txClient);
    });
    mockPrisma.fitnessPlan.findUnique.mockResolvedValue(createMockPlan());

    await makeAuthenticatedPlanRequest({ goal: 'Lose weight', durationDays: 14 });

    expect(mockPrisma.fitnessPlan.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', status: 'ACTIVE' },
        data: { status: 'CANCELLED' },
      }),
    );
  });

  it('should return 404 when user not found', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);

    const response = await makeAuthenticatedPlanRequest({
      goal: 'Build muscle',
      durationDays: 7,
    });

    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body.error).toBe('User not found');
  });

  it('should return 400 for invalid plan duration', async () => {
    const response = await makeAuthenticatedPlanRequest({
      goal: 'Build muscle',
      durationDays: 10, // Invalid: must be 7, 14, or 28
    });

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('Validation failed');
  });

  it('should return 400 for empty goal', async () => {
    const response = await makeAuthenticatedPlanRequest({
      goal: '',
      durationDays: 7,
    });

    expect(response.status).toBe(400);
  });

  it('should return 401 when unauthenticated', async () => {
    const { POST } = await import('@/app/api/plan/generate/route');

    const req = new NextRequest(new URL('http://localhost:3000/api/plan/generate'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal: 'Build muscle', durationDays: 7 }),
    });

    const response = await POST(req);
    expect(response.status).toBe(401);
  });

  it('should return 500 when AI generation fails', async () => {
    const user = createMockUser({ id: 'user-1' });
    mockPrisma.user.findUnique.mockResolvedValue(user);
    mockPrisma.dailyAggregate.findMany.mockResolvedValue([]);
    mockPrisma.fitnessPlan.updateMany.mockResolvedValue({ count: 0 });
    mockGenerateFitnessPlan.mockRejectedValue(new Error('OpenAI API error'));

    const response = await makeAuthenticatedPlanRequest({
      goal: 'Build muscle',
      durationDays: 7,
    });

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error).toBe('Failed to generate plan');
  });

  it('should pass excluded workout types to AI', async () => {
    const user = createMockUser({ id: 'user-1' });
    mockPrisma.user.findUnique.mockResolvedValue(user);
    mockPrisma.dailyAggregate.findMany.mockResolvedValue([]);
    mockPrisma.fitnessPlan.updateMany.mockResolvedValue({ count: 0 });
    mockGenerateFitnessPlan.mockResolvedValue(createMockAiPlanResponse(7));

    mockPrisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      const txClient = createMockPrismaClient();
      txClient.fitnessPlan.create.mockResolvedValue(createMockPlan());
      txClient.planDay.create.mockResolvedValue(createMockPlanDay());
      txClient.planWorkout.create.mockResolvedValue(createMockPlanWorkout());
      txClient.workoutType.findFirst.mockResolvedValue(null);
      return fn(txClient);
    });
    mockPrisma.fitnessPlan.findUnique.mockResolvedValue(createMockPlan());

    await makeAuthenticatedPlanRequest({
      goal: 'Build muscle',
      durationDays: 7,
      excludedWorkoutTypes: ['Swimming'],
    });

    expect(mockGenerateFitnessPlan).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'Build muscle',
      7,
      ['Swimming'],
    );
  });
});

// Import helper for transaction mock
function createMockPrismaClient(): MockPrismaClient {
  const { createMockPrismaClient: create } = require('../helpers/prisma-mock');
  return create();
}
