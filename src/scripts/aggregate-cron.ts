import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { computeAdherenceForDate, upsertAdherenceScore } from '../lib/adherence';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function runDailyAggregation(targetDate?: Date): Promise<void> {
  const date = targetDate ?? getYesterdayUTC();
  const nextDate = new Date(date);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);

  console.log(`Running aggregation for ${date.toISOString().split('T')[0]}...`);

  // Find all users with raw metrics on the target date
  const usersWithData = await prisma.rawHealthMetric.findMany({
    where: { timestamp: { gte: date, lt: nextDate } },
    select: { userId: true },
    distinct: ['userId'],
  });

  console.log(`Found ${usersWithData.length} users with data.`);

  for (const { userId } of usersWithData) {
    try {
      await processUser(userId, date, nextDate);
    } catch (error) {
      console.error(`Error processing user ${userId}:`, error);
    }
  }

  console.log('Aggregation complete.');
}

async function processUser(userId: string, date: Date, nextDate: Date): Promise<void> {
  // 1. Compute daily aggregate from raw metrics
  const rawMetrics = await prisma.rawHealthMetric.findMany({
    where: { userId, timestamp: { gte: date, lt: nextDate } },
  });

  if (rawMetrics.length === 0) return;

  const totalSteps = rawMetrics.reduce((sum, m) => sum + m.steps, 0);
  const heartRates = rawMetrics.filter((m) => m.heartRate !== null).map((m) => m.heartRate!);
  const avgHr = heartRates.length > 0
    ? Math.round(heartRates.reduce((a, b) => a + b, 0) / heartRates.length)
    : null;
  const maxHr = heartRates.length > 0 ? Math.max(...heartRates) : null;
  const minHr = heartRates.length > 0 ? Math.min(...heartRates) : null;
  const calories = rawMetrics.reduce((sum, m) => sum + m.calories, 0);
  const activeMinutes = rawMetrics.reduce((sum, m) => sum + m.activeMinutes, 0);

  // Get sleep data
  const sleepSessions = await prisma.sleepSession.findMany({
    where: { userId, startTime: { gte: date, lt: nextDate } },
  });
  const sleepHours = sleepSessions.reduce((sum, s) => sum + s.durationMinutes / 60, 0);

  // Upsert daily aggregate
  await prisma.dailyAggregate.upsert({
    where: { userId_date: { userId, date } },
    update: { totalSteps, avgHr, maxHr, minHr, sleepHours, activeMinutes, calories },
    create: { userId, date, totalSteps, avgHr, maxHr, minHr, sleepHours, activeMinutes, calories },
  });

  // 2. Check goal completion against active plan
  const activePlan = await prisma.fitnessPlan.findFirst({
    where: { userId, status: 'ACTIVE', startDate: { lte: date }, endDate: { gte: date } },
    include: {
      planDays: {
        where: { date },
        include: { planWorkouts: true },
      },
    },
  });

  if (activePlan && activePlan.planDays.length > 0) {
    const planDay = activePlan.planDays[0];
    const workoutSessions = await prisma.workoutSession.count({
      where: { userId, startTime: { gte: date, lt: nextDate } },
    });

    const stepGoalMet = totalSteps >= planDay.stepTarget;
    const sleepGoalMet = sleepHours >= planDay.sleepTargetHours;
    const workoutGoalMet = workoutSessions >= planDay.planWorkouts.length;

    await prisma.goalCompletion.upsert({
      where: { userId_date: { userId, date } },
      update: { stepGoalMet, sleepGoalMet, workoutGoalMet },
      create: { userId, date, stepGoalMet, sleepGoalMet, workoutGoalMet },
    });

    // 3. Compute adherence score
    try {
      const { result, deviations } = await computeAdherenceForDate(userId, activePlan.id, date);
      await upsertAdherenceScore(userId, activePlan.id, date, result, deviations);

      // 4. If HIGH severity deviations, create adjustment suggestion
      const highDeviations = deviations.filter((d) => d.severity === 'HIGH');
      if (highDeviations.length > 0) {
        console.log(`User ${userId}: ${highDeviations.length} HIGH severity deviations detected.`);

        // Create a plan adjustment record (AI call would go here in production)
        await prisma.aiPlanAdjustment.create({
          data: {
            planId: activePlan.id,
            date,
            adjustmentReason: highDeviations.map((d) => d.message).join('; '),
            oldPlanJson: activePlan.planDays as unknown as Record<string, unknown>,
            newPlanJson: null, // Would be populated by AI in production
          },
        });
      }
    } catch (error) {
      console.error(`Adherence computation failed for user ${userId}:`, error);
    }
  }

  // 5. Create mock AI daily summary (skip actual AI call if no API key)
  if (!process.env.OPENAI_API_KEY) {
    const recoveryScore = sleepHours >= 7 ? 75 + Math.random() * 20 : 40 + Math.random() * 30;
    const fatigueScore = activeMinutes > 60 ? 50 + Math.random() * 30 : 20 + Math.random() * 30;

    await prisma.aiDailySummary.upsert({
      where: { userId_date: { userId, date } },
      update: {
        recoveryScore: Math.round(recoveryScore),
        fatigueScore: Math.round(fatigueScore),
        aiSummary: `Daily summary: ${totalSteps} steps, ${sleepHours.toFixed(1)}h sleep, ${Math.round(activeMinutes)}min active.`,
        recommendations: [
          sleepHours < 7 ? 'Try to get more sleep tonight' : 'Good sleep — keep it up',
          totalSteps < 8000 ? 'Try to increase your step count' : 'Great step count today',
        ],
      },
      create: {
        userId,
        date,
        recoveryScore: Math.round(recoveryScore),
        fatigueScore: Math.round(fatigueScore),
        aiSummary: `Daily summary: ${totalSteps} steps, ${sleepHours.toFixed(1)}h sleep, ${Math.round(activeMinutes)}min active.`,
        recommendations: [
          sleepHours < 7 ? 'Try to get more sleep tonight' : 'Good sleep — keep it up',
          totalSteps < 8000 ? 'Try to increase your step count' : 'Great step count today',
        ],
      },
    });
  }

  console.log(`Processed user ${userId}: ${totalSteps} steps, ${sleepHours.toFixed(1)}h sleep`);
}

function getYesterdayUTC(): Date {
  const now = new Date();
  const yesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return yesterday;
}

// Run
runDailyAggregation()
  .catch((e: unknown) => {
    console.error('Aggregation failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
