import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY ?? '',
});

const MODEL = 'gpt-4o-mini';

interface MotivationalContext {
  userName: string;
  activityLevel: string;
  adherenceScore: number;
  stepProgress: number;
  actualSteps: number;
  stepTarget: number;
  calorieProgress: number;
  workoutCompleted: boolean;
  isRestDay: boolean;
  plannedWorkouts: number;
  timeOfDay: 'morning' | 'afternoon' | 'evening';
}

type MessageType = 'encouragement' | 'celebration' | 'gentle_nudge' | 'rest_reminder';

interface MotivationalResult {
  message: string;
  type: MessageType;
}

export async function generateMotivationalMessage(
  ctx: MotivationalContext,
): Promise<MotivationalResult> {
  // Determine message type based on context
  const messageType = determineMessageType(ctx);

  // If no OpenAI key, use template-based fallback
  if (!process.env.OPENAI_API_KEY) {
    return {
      message: getFallbackMessage(ctx, messageType),
      type: messageType,
    };
  }

  try {
    const systemPrompt = `You are a warm, encouraging fitness coach. Generate a SHORT motivational message (1-2 sentences max) based on the user's current progress. Be specific with numbers. Never be judgmental. Use a conversational tone.`;

    const userPrompt = buildPrompt(ctx, messageType);

    const completion = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.8,
      max_tokens: 100,
    });

    const message = completion.choices[0]?.message?.content?.trim();

    return {
      message: message ?? getFallbackMessage(ctx, messageType),
      type: messageType,
    };
  } catch {
    return {
      message: getFallbackMessage(ctx, messageType),
      type: messageType,
    };
  }
}

function determineMessageType(ctx: MotivationalContext): MessageType {
  if (ctx.isRestDay) return 'rest_reminder';
  if (ctx.adherenceScore >= 80) return 'celebration';
  if (ctx.adherenceScore >= 50) return 'encouragement';
  return 'gentle_nudge';
}

function buildPrompt(ctx: MotivationalContext, messageType: MessageType): string {
  const stepsRemaining = Math.max(ctx.stepTarget - ctx.actualSteps, 0);
  const timeContext = ctx.timeOfDay === 'morning'
    ? 'It\'s still early in the day.'
    : ctx.timeOfDay === 'afternoon'
      ? 'It\'s the afternoon.'
      : 'It\'s evening, the day is wrapping up.';

  return `User: ${ctx.userName} (${ctx.activityLevel} level)
${timeContext}

Today's progress:
- Steps: ${ctx.actualSteps} / ${ctx.stepTarget} (${ctx.stepProgress}%, ${stepsRemaining} remaining)
- Calories: ${ctx.calorieProgress}% of target
- Workout: ${ctx.workoutCompleted ? 'Completed' : `Not yet (${ctx.plannedWorkouts} planned)`}
- Rest day: ${ctx.isRestDay ? 'Yes' : 'No'}
- Overall adherence: ${ctx.adherenceScore}%

Generate a "${messageType}" message. ${messageType === 'celebration' ? 'Celebrate their progress!' : messageType === 'encouragement' ? 'Encourage them gently with a specific actionable tip.' : messageType === 'gentle_nudge' ? 'Be understanding about a busy day, suggest something small and doable.' : 'Remind them rest is important and they\'ve earned it.'}`;
}

function getFallbackMessage(ctx: MotivationalContext, messageType: MessageType): string {
  const stepsRemaining = Math.max(ctx.stepTarget - ctx.actualSteps, 0);

  switch (messageType) {
    case 'celebration':
      if (ctx.workoutCompleted) {
        return `Workout done! You're at ${ctx.actualSteps.toLocaleString()} steps — amazing consistency, ${ctx.userName}!`;
      }
      return `${ctx.actualSteps.toLocaleString()} steps and counting! Just ${stepsRemaining.toLocaleString()} to go — you've got this!`;

    case 'encouragement':
      return `Good progress so far! A ${stepsRemaining > 3000 ? '20-minute walk' : 'quick 10-minute stroll'} could get you closer to your step goal.`;

    case 'gentle_nudge':
      return `Busy day? Even 10 minutes of movement counts. Every step matters, ${ctx.userName}!`;

    case 'rest_reminder':
      return `Today's a rest day — recovery is part of the plan! Your body is getting stronger even while resting.`;
  }
}
