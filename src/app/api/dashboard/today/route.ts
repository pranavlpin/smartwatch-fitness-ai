import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth, type AuthenticatedRequest } from '@/lib/auth';
import { todayUTC } from '@/lib/utils';

async function handler(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const userId = req.userId;
    const today = todayUTC();

    // Fetch today's aggregate, goal completion, AI summary, and active plan workout in parallel
    const [aggregate, goalCompletion, aiSummary, activePlan] = await Promise.all([
      prisma.dailyAggregate.findUnique({
        where: { userId_date: { userId, date: today } },
      }),
      prisma.goalCompletion.findUnique({
        where: { userId_date: { userId, date: today } },
      }),
      prisma.aiDailySummary.findUnique({
        where: { userId_date: { userId, date: today } },
      }),
      prisma.fitnessPlan.findFirst({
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
              planWorkouts: {
                include: { workoutType: true },
                orderBy: { orderIndex: 'asc' },
              },
            },
          },
        },
      }),
    ]);

    // Fallback: compute aggregate from raw metrics if none exists
    let todayAggregate = aggregate;
    if (!todayAggregate) {
      const tomorrow = new Date(today);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

      const rawMetrics = await prisma.rawHealthMetric.findMany({
        where: {
          userId,
          timestamp: { gte: today, lt: tomorrow },
        },
      });

      if (rawMetrics.length > 0) {
        const totalSteps = rawMetrics.reduce((sum, m) => sum + m.steps, 0);
        const heartRates = rawMetrics.filter((m) => m.heartRate !== null).map((m) => m.heartRate!);
        const avgHr = heartRates.length > 0 ? Math.round(heartRates.reduce((a, b) => a + b, 0) / heartRates.length) : null;
        const maxHr = heartRates.length > 0 ? Math.max(...heartRates) : null;
        const minHr = heartRates.length > 0 ? Math.min(...heartRates) : null;
        const calories = rawMetrics.reduce((sum, m) => sum + m.calories, 0);
        const activeMinutes = rawMetrics.reduce((sum, m) => sum + m.activeMinutes, 0);

        todayAggregate = {
          id: 'computed',
          userId,
          date: today,
          totalSteps: totalSteps,
          avgHr,
          maxHr,
          minHr,
          sleepHours: 0,
          activeMinutes,
          calories,
          createdAt: new Date(),
        };
      }
    }

    // Get yesterday's aggregate for delta comparison
    const yesterday = new Date(today);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yesterdayAggregate = await prisma.dailyAggregate.findUnique({
      where: { userId_date: { userId, date: yesterday } },
    });

    return NextResponse.json({
      today: todayAggregate ?? null,
      yesterday: yesterdayAggregate ?? null,
      goalCompletion: goalCompletion ?? null,
      aiSummary: aiSummary ?? null,
      todayWorkouts: activePlan?.planDays[0]?.planWorkouts ?? [],
    });
  } catch (error) {
    console.error('Dashboard today error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export const GET = withAuth(handler);
