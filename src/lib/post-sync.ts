import { prisma } from './db';
import { todayUTC } from './utils';
import { generateMotivationalMessage } from './motivational-ai';

export interface PostSyncStatus {
  adherenceScore: number;
  stepProgress: number;
  calorieProgress: number;
  activeMinutesProgress: number;
  workoutCompleted: boolean;
  isRestDay: boolean;
  motivationalMessage: string;
  messageType: 'encouragement' | 'celebration' | 'gentle_nudge' | 'rest_reminder';
}

export async function calculatePostSyncStatus(userId: string): Promise<PostSyncStatus | null> {
  const today = todayUTC();
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  // Get active plan and today's targets
  const activePlan = await prisma.fitnessPlan.findFirst({
    where: {
      userId,
      status: 'ACTIVE',
      startDate: { lte: today },
      endDate: { gte: today },
    },
    include: {
      planDays: {
        where: { date: today },
        include: {
          planWorkouts: { include: { workoutType: true } },
        },
      },
    },
  });

  if (!activePlan || activePlan.planDays.length === 0) {
    return null; // No active plan for today
  }

  const planDay = activePlan.planDays[0];
  const stepTarget = planDay.stepTarget;
  const calorieTarget = planDay.calorieTarget;

  // Aggregate today's actual data from raw metrics
  const rawMetrics = await prisma.rawHealthMetric.findMany({
    where: {
      userId,
      timestamp: { gte: today, lt: tomorrow },
    },
  });

  const actualSteps = rawMetrics.reduce((sum, m) => sum + m.steps, 0);
  const actualCalories = rawMetrics.reduce((sum, m) => sum + m.calories, 0);
  const actualActiveMinutes = rawMetrics.reduce((sum, m) => sum + m.activeMinutes, 0);

  // Check if any workout sessions exist for today
  const todayWorkouts = await prisma.workoutSession.findMany({
    where: {
      userId,
      startTime: { gte: today, lt: tomorrow },
    },
  });

  const workoutCompleted = todayWorkouts.length > 0;
  const plannedWorkouts = planDay.planWorkouts.length;
  const isRestDay = plannedWorkouts === 0;

  // Calculate progress percentages
  const stepProgress = stepTarget > 0 ? Math.min(Math.round((actualSteps / stepTarget) * 100), 150) : 100;
  const calorieProgress = calorieTarget > 0 ? Math.min(Math.round((actualCalories / calorieTarget) * 100), 150) : 100;
  const activeMinutesProgress = planDay.sleepTargetHours > 0
    ? Math.min(Math.round((actualActiveMinutes / 60) * 100), 150)
    : 100;

  // Calculate overall adherence score (weighted average)
  const workoutScore = isRestDay ? 100 : (workoutCompleted ? 100 : 0);
  const adherenceScore = Math.round(
    stepProgress * 0.3 +
    calorieProgress * 0.2 +
    workoutScore * 0.35 +
    Math.min(activeMinutesProgress, 100) * 0.15
  );

  // Get user context for AI message
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, activityLevel: true },
  });

  // Determine time of day
  const hour = new Date().getUTCHours();
  const timeOfDay: 'morning' | 'afternoon' | 'evening' =
    hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';

  // Check if we have a cached message from the last hour
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const cachedSummary = await prisma.aiDailySummary.findUnique({
    where: { userId_date: { userId, date: today } },
  });

  let motivationalMessage: string;
  let messageType: PostSyncStatus['messageType'];

  if (cachedSummary?.generatedAt && cachedSummary.generatedAt > oneHourAgo && cachedSummary.recommendations) {
    // Use cached message
    const cached = cachedSummary.recommendations as { motivationalMessage?: string; messageType?: string };
    motivationalMessage = cached.motivationalMessage ?? 'Keep going!';
    messageType = (cached.messageType as PostSyncStatus['messageType']) ?? 'encouragement';
  } else {
    // Generate fresh AI message
    const aiResult = await generateMotivationalMessage({
      userName: user?.name ?? 'there',
      activityLevel: user?.activityLevel ?? 'BEGINNER',
      adherenceScore,
      stepProgress,
      actualSteps,
      stepTarget,
      calorieProgress,
      workoutCompleted,
      isRestDay,
      plannedWorkouts,
      timeOfDay,
    });

    motivationalMessage = aiResult.message;
    messageType = aiResult.type;

    // Cache the message in ai_daily_summary
    await prisma.aiDailySummary.upsert({
      where: { userId_date: { userId, date: today } },
      update: {
        recommendations: {
          motivationalMessage,
          messageType,
          generatedAt: new Date().toISOString(),
        },
        generatedAt: new Date(),
      },
      create: {
        userId,
        date: today,
        aiSummary: '',
        recommendations: {
          motivationalMessage,
          messageType,
          generatedAt: new Date().toISOString(),
        },
        generatedAt: new Date(),
      },
    });
  }

  // Update goal completion
  await prisma.goalCompletion.upsert({
    where: { userId_date: { userId, date: today } },
    update: {
      stepGoalMet: stepProgress >= 100,
      sleepGoalMet: false, // Updated by cron (sleep data comes later)
      workoutGoalMet: workoutCompleted || isRestDay,
    },
    create: {
      userId,
      date: today,
      stepGoalMet: stepProgress >= 100,
      sleepGoalMet: false,
      workoutGoalMet: workoutCompleted || isRestDay,
    },
  });

  return {
    adherenceScore: Math.min(adherenceScore, 100),
    stepProgress,
    calorieProgress,
    activeMinutesProgress,
    workoutCompleted,
    isRestDay,
    motivationalMessage,
    messageType,
  };
}
