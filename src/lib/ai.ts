import OpenAI from 'openai';
import { aiPlanResponseSchema, aiDailySummaryResponseSchema, type AiPlanResponse, type AiDailySummaryResponse } from './validators';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY ?? '',
});

const MODEL = 'gpt-4o-mini';

interface UserContext {
  age?: number | null;
  weightKg?: number | null;
  heightCm?: number | null;
  fitnessGoal?: string | null;
  activityLevel: string;
}

interface DailyAggregateContext {
  date: Date;
  totalSteps: number;
  avgHr: number | null;
  sleepHours: number;
  activeMinutes: number;
  calories: number;
}

// ──────────────────────────────────────────────
// Plan Generation
// ──────────────────────────────────────────────
export async function generateFitnessPlan(
  user: UserContext,
  recentData: DailyAggregateContext[],
  goal: string,
  durationDays: number,
  excludedTypes?: string[],
): Promise<AiPlanResponse> {
  const systemPrompt = `You are a certified fitness coach and exercise scientist. Generate structured fitness plans as JSON.

IMPORTANT: You must respond with ONLY valid JSON matching this exact schema:
{
  "planName": "string - descriptive name for the plan",
  "days": [
    {
      "dayNumber": number,
      "restDay": boolean,
      "stepTarget": number (default 8000),
      "sleepTargetHours": number (default 7),
      "calorieTarget": number (default 2000),
      "workouts": [
        {
          "workoutType": "string - e.g. Running, Weight Training, Yoga",
          "category": "CARDIO" | "STRENGTH" | "FLEXIBILITY" | "BALANCE",
          "durationMinutes": number,
          "intensity": "LOW" | "MEDIUM" | "HIGH",
          "sets": number (optional, for strength),
          "reps": number (optional, for strength),
          "targetHrZone": "string (optional)",
          "notes": "string (optional)"
        }
      ]
    }
  ]
}

Guidelines:
- Include 1-2 rest days per week
- Progressive overload: increase intensity/volume over weeks
- Balance muscle groups for strength training
- Include warm-up and cool-down notes
- Adjust targets based on user's current fitness data`;

  const userPrompt = buildPlanPrompt(user, recentData, goal, durationDays, excludedTypes);

  const response = await callOpenAI(systemPrompt, userPrompt);
  const parsed = aiPlanResponseSchema.safeParse(response);

  if (!parsed.success) {
    // Retry with error correction
    const retryPrompt = `The previous response had validation errors: ${JSON.stringify(parsed.error.issues)}.
Please fix and return valid JSON matching the schema. Original request: ${userPrompt}`;
    const retryResponse = await callOpenAI(systemPrompt, retryPrompt);
    const retryParsed = aiPlanResponseSchema.safeParse(retryResponse);

    if (!retryParsed.success) {
      throw new Error(`AI response validation failed after retry: ${JSON.stringify(retryParsed.error.issues)}`);
    }
    return retryParsed.data;
  }

  return parsed.data;
}

// ──────────────────────────────────────────────
// Daily Summary Generation
// ──────────────────────────────────────────────
export async function generateDailySummary(
  user: UserContext,
  todayData: DailyAggregateContext,
  recentData: DailyAggregateContext[],
): Promise<AiDailySummaryResponse> {
  const systemPrompt = `You are a fitness and wellness analyst. Analyze health data and provide daily summaries as JSON.

Respond with ONLY valid JSON matching this schema:
{
  "recoveryScore": number (0-100, based on sleep quality and heart rate patterns),
  "fatigueScore": number (0-100, higher means more fatigued),
  "summary": "string - 2-3 sentence summary of the day's health metrics",
  "recommendations": ["string array - 2-4 actionable recommendations"]
}`;

  const userPrompt = `Analyze today's health data for the user:

User Profile: Age ${user.age ?? 'unknown'}, Weight ${user.weightKg ?? 'unknown'}kg, Height ${user.heightCm ?? 'unknown'}cm, Activity Level: ${user.activityLevel}

Today's Data:
- Steps: ${todayData.totalSteps}
- Avg Heart Rate: ${todayData.avgHr ?? 'N/A'}
- Sleep: ${todayData.sleepHours} hours
- Active Minutes: ${todayData.activeMinutes}
- Calories: ${todayData.calories}

Recent 7-day averages:
- Avg Steps: ${Math.round(recentData.reduce((s, d) => s + d.totalSteps, 0) / Math.max(recentData.length, 1))}
- Avg Sleep: ${(recentData.reduce((s, d) => s + d.sleepHours, 0) / Math.max(recentData.length, 1)).toFixed(1)} hours
- Avg Active Minutes: ${Math.round(recentData.reduce((s, d) => s + d.activeMinutes, 0) / Math.max(recentData.length, 1))}

Provide recovery score, fatigue score, summary, and recommendations.`;

  const response = await callOpenAI(systemPrompt, userPrompt);
  const parsed = aiDailySummaryResponseSchema.safeParse(response);

  if (!parsed.success) {
    throw new Error(`AI daily summary validation failed: ${JSON.stringify(parsed.error.issues)}`);
  }

  return parsed.data;
}

// ──────────────────────────────────────────────
// Plan Adjustment Suggestion
// ──────────────────────────────────────────────
export async function suggestPlanAdjustment(
  user: UserContext,
  recentData: DailyAggregateContext[],
  currentPlanJson: unknown,
): Promise<{ shouldAdjust: boolean; reason: string; adjustedPlan?: AiPlanResponse }> {
  const systemPrompt = `You are a fitness coach reviewing a user's progress. Determine if their plan needs adjustment.

Respond with ONLY valid JSON:
{
  "shouldAdjust": boolean,
  "reason": "string explaining why or why not",
  "adjustedPlan": { ... plan object if shouldAdjust is true, or null }
}

Adjust if:
- User consistently exceeds targets (>120% for 3+ days) → increase intensity
- User consistently misses targets (<60% for 3+ days) → decrease intensity
- Sleep is consistently low (<6 hours) → reduce next day's workout intensity`;

  const userPrompt = `User: Age ${user.age ?? 'unknown'}, Level: ${user.activityLevel}

Recent 3-day performance:
${recentData.slice(-3).map((d) => `- Date: ${d.date.toISOString().split('T')[0]}, Steps: ${d.totalSteps}, Sleep: ${d.sleepHours}h, Active: ${d.activeMinutes}min`).join('\n')}

Current plan: ${JSON.stringify(currentPlanJson)}

Should the plan be adjusted?`;

  const response = await callOpenAI(systemPrompt, userPrompt);
  return response as { shouldAdjust: boolean; reason: string; adjustedPlan?: AiPlanResponse };
}

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────
function buildPlanPrompt(
  user: UserContext,
  recentData: DailyAggregateContext[],
  goal: string,
  durationDays: number,
  excludedTypes?: string[],
): string {
  const recentSummary = recentData.length > 0
    ? `Recent 7-day averages:
- Steps: ${Math.round(recentData.reduce((s, d) => s + d.totalSteps, 0) / recentData.length)}/day
- Sleep: ${(recentData.reduce((s, d) => s + d.sleepHours, 0) / recentData.length).toFixed(1)} hours/night
- Active Minutes: ${Math.round(recentData.reduce((s, d) => s + d.activeMinutes, 0) / recentData.length)}/day
- Avg Heart Rate: ${recentData.filter((d) => d.avgHr).length > 0 ? Math.round(recentData.filter((d) => d.avgHr).reduce((s, d) => s + d.avgHr!, 0) / recentData.filter((d) => d.avgHr).length) : 'N/A'} bpm`
    : 'No recent activity data available.';

  const exclusions = excludedTypes?.length
    ? `\nExclude these workout types: ${excludedTypes.join(', ')}`
    : '';

  return `Generate a ${durationDays}-day progressive fitness plan.

User Profile:
- Age: ${user.age ?? 'unknown'}
- Weight: ${user.weightKg ?? 'unknown'} kg
- Height: ${user.heightCm ?? 'unknown'} cm
- Fitness Goal: ${goal}
- Activity Level: ${user.activityLevel}

${recentSummary}
${exclusions}

Include daily step goals, sleep targets, calorie targets, and specific workouts.
Make the plan progressive — gradually increase intensity over the ${durationDays} days.`;
}

async function callOpenAI(systemPrompt: string, userPrompt: string): Promise<unknown> {
  const completion = await openai.chat.completions.create({
    model: MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.7,
    max_tokens: 4000,
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) {
    throw new Error('Empty response from OpenAI');
  }

  return JSON.parse(content) as unknown;
}
