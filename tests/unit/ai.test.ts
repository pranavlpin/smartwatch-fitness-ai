import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockAiPlanResponse } from '../factories/plan-factory';

// ── Mock OpenAI ─────────────────────────────────
const mockCreate = vi.fn();

vi.mock('openai', () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: mockCreate,
        },
      },
    })),
  };
});

// ── Tests ───────────────────────────────────────
describe('AI Plan Generation — generateFitnessPlan', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockUser = {
    age: 30,
    weightKg: 75,
    heightCm: 175,
    fitnessGoal: 'Build muscle',
    activityLevel: 'INTERMEDIATE',
  };

  const mockRecentData = [
    {
      date: new Date('2025-06-14'),
      totalSteps: 8000,
      avgHr: 72,
      sleepHours: 7,
      activeMinutes: 40,
      calories: 2200,
    },
  ];

  it('should call OpenAI and return a validated plan response', async () => {
    const aiResponse = createMockAiPlanResponse(7);
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify(aiResponse) } }],
    });

    const { generateFitnessPlan } = await import('@/lib/ai');
    const result = await generateFitnessPlan(mockUser, mockRecentData, 'Build muscle', 7);

    expect(result.planName).toBeDefined();
    expect(result.days).toHaveLength(7);
    expect(result.days[0].dayNumber).toBe(1);
    expect(mockCreate).toHaveBeenCalledOnce();
  });

  it('should retry once when initial response fails validation', async () => {
    // First call returns invalid (missing planName)
    mockCreate
      .mockResolvedValueOnce({
        choices: [{ message: { content: JSON.stringify({ days: [] }) } }],
      })
      // Retry returns valid
      .mockResolvedValueOnce({
        choices: [{ message: { content: JSON.stringify(createMockAiPlanResponse(7)) } }],
      });

    const { generateFitnessPlan } = await import('@/lib/ai');
    const result = await generateFitnessPlan(mockUser, mockRecentData, 'Lose weight', 7);

    expect(result.planName).toBeDefined();
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it('should throw error when both attempts fail validation', async () => {
    // Both calls return invalid data
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify({ bad: 'data' }) } }],
    });

    const { generateFitnessPlan } = await import('@/lib/ai');

    await expect(
      generateFitnessPlan(mockUser, mockRecentData, 'Build muscle', 7),
    ).rejects.toThrow('AI response validation failed after retry');
  });

  it('should throw error when OpenAI returns empty content', async () => {
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: null } }],
    });

    const { generateFitnessPlan } = await import('@/lib/ai');

    await expect(
      generateFitnessPlan(mockUser, mockRecentData, 'Build muscle', 7),
    ).rejects.toThrow('Empty response from OpenAI');
  });

  it('should use json_object response format', async () => {
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify(createMockAiPlanResponse(7)) } }],
    });

    const { generateFitnessPlan } = await import('@/lib/ai');
    await generateFitnessPlan(mockUser, mockRecentData, 'Build muscle', 7);

    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.response_format).toEqual({ type: 'json_object' });
    expect(callArgs.model).toBe('gpt-4o-mini');
  });

  it('should handle excluded workout types in the prompt', async () => {
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify(createMockAiPlanResponse(7)) } }],
    });

    const { generateFitnessPlan } = await import('@/lib/ai');
    await generateFitnessPlan(mockUser, mockRecentData, 'General fitness', 7, ['Swimming', 'Cycling']);

    const callArgs = mockCreate.mock.calls[0][0];
    const userMessage = callArgs.messages.find((m: { role: string }) => m.role === 'user');
    expect(userMessage.content).toContain('Swimming');
    expect(userMessage.content).toContain('Cycling');
  });
});

describe('AI Daily Summary — generateDailySummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockUser = {
    age: 30,
    weightKg: 75,
    heightCm: 175,
    fitnessGoal: 'Stay healthy',
    activityLevel: 'INTERMEDIATE',
  };

  it('should return a validated daily summary', async () => {
    const summaryResponse = {
      recoveryScore: 85,
      fatigueScore: 20,
      summary: 'Good day overall with solid activity levels.',
      recommendations: ['Keep up the step count', 'Try to sleep earlier'],
    };

    mockCreate.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify(summaryResponse) } }],
    });

    const { generateDailySummary } = await import('@/lib/ai');
    const result = await generateDailySummary(
      mockUser,
      { date: new Date(), totalSteps: 9000, avgHr: 70, sleepHours: 7.5, activeMinutes: 45, calories: 2100 },
      [],
    );

    expect(result.recoveryScore).toBe(85);
    expect(result.fatigueScore).toBe(20);
    expect(result.summary).toBeDefined();
    expect(result.recommendations).toHaveLength(2);
  });

  it('should throw when daily summary validation fails', async () => {
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify({ invalid: true }) } }],
    });

    const { generateDailySummary } = await import('@/lib/ai');

    await expect(
      generateDailySummary(
        mockUser,
        { date: new Date(), totalSteps: 9000, avgHr: 70, sleepHours: 7.5, activeMinutes: 45, calories: 2100 },
        [],
      ),
    ).rejects.toThrow('AI daily summary validation failed');
  });
});

describe('AI Plan Adjustment — suggestPlanAdjustment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return adjustment suggestion', async () => {
    const adjustmentResponse = {
      shouldAdjust: true,
      reason: 'User consistently exceeding targets',
      adjustedPlan: createMockAiPlanResponse(7),
    };

    mockCreate.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify(adjustmentResponse) } }],
    });

    const { suggestPlanAdjustment } = await import('@/lib/ai');
    const result = await suggestPlanAdjustment(
      { age: 30, weightKg: 75, heightCm: 175, fitnessGoal: 'Build muscle', activityLevel: 'INTERMEDIATE' },
      [{ date: new Date(), totalSteps: 15000, avgHr: 70, sleepHours: 8, activeMinutes: 90, calories: 3000 }],
      {},
    );

    expect(result.shouldAdjust).toBe(true);
    expect(result.reason).toBeDefined();
  });

  it('should return no adjustment when not needed', async () => {
    mockCreate.mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            shouldAdjust: false,
            reason: 'Performance is on track',
          }),
        },
      }],
    });

    const { suggestPlanAdjustment } = await import('@/lib/ai');
    const result = await suggestPlanAdjustment(
      { age: 30, weightKg: 75, heightCm: 175, fitnessGoal: null, activityLevel: 'BEGINNER' },
      [],
      {},
    );

    expect(result.shouldAdjust).toBe(false);
  });
});
