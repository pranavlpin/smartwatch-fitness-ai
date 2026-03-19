import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth, type AuthenticatedRequest } from '@/lib/auth';
import { todayUTC, daysAgoUTC } from '@/lib/utils';

async function handler(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const userId = req.userId;
    const today = todayUTC();
    const weekAgo = daysAgoUTC(7);
    const twoWeeksAgo = daysAgoUTC(14);

    // Fetch this week and last week aggregates in parallel
    const [thisWeek, lastWeek, goalCompletions] = await Promise.all([
      prisma.dailyAggregate.findMany({
        where: {
          userId,
          date: { gte: weekAgo, lte: today },
        },
        orderBy: { date: 'asc' },
      }),
      prisma.dailyAggregate.findMany({
        where: {
          userId,
          date: { gte: twoWeeksAgo, lt: weekAgo },
        },
        orderBy: { date: 'asc' },
      }),
      prisma.goalCompletion.findMany({
        where: {
          userId,
          date: { gte: weekAgo, lte: today },
        },
        orderBy: { date: 'asc' },
      }),
    ]);

    // Calculate weekly totals
    const thisWeekTotals = {
      totalSteps: thisWeek.reduce((sum, d) => sum + d.totalSteps, 0),
      totalCalories: thisWeek.reduce((sum, d) => sum + d.calories, 0),
      avgSleepHours: thisWeek.length > 0
        ? thisWeek.reduce((sum, d) => sum + d.sleepHours, 0) / thisWeek.length
        : 0,
      avgActiveMinutes: thisWeek.length > 0
        ? thisWeek.reduce((sum, d) => sum + d.activeMinutes, 0) / thisWeek.length
        : 0,
      avgHr: thisWeek.filter((d) => d.avgHr !== null).length > 0
        ? Math.round(
            thisWeek.filter((d) => d.avgHr !== null).reduce((sum, d) => sum + d.avgHr!, 0) /
            thisWeek.filter((d) => d.avgHr !== null).length,
          )
        : null,
    };

    const lastWeekTotals = {
      totalSteps: lastWeek.reduce((sum, d) => sum + d.totalSteps, 0),
      totalCalories: lastWeek.reduce((sum, d) => sum + d.calories, 0),
      avgSleepHours: lastWeek.length > 0
        ? lastWeek.reduce((sum, d) => sum + d.sleepHours, 0) / lastWeek.length
        : 0,
      avgActiveMinutes: lastWeek.length > 0
        ? lastWeek.reduce((sum, d) => sum + d.activeMinutes, 0) / lastWeek.length
        : 0,
    };

    // Calculate deltas
    const deltas = {
      steps: lastWeekTotals.totalSteps > 0
        ? Math.round(((thisWeekTotals.totalSteps - lastWeekTotals.totalSteps) / lastWeekTotals.totalSteps) * 100)
        : null,
      calories: lastWeekTotals.totalCalories > 0
        ? Math.round(((thisWeekTotals.totalCalories - lastWeekTotals.totalCalories) / lastWeekTotals.totalCalories) * 100)
        : null,
      sleep: lastWeekTotals.avgSleepHours > 0
        ? Math.round(((thisWeekTotals.avgSleepHours - lastWeekTotals.avgSleepHours) / lastWeekTotals.avgSleepHours) * 100)
        : null,
    };

    return NextResponse.json({
      dailyAggregates: thisWeek,
      thisWeekTotals,
      lastWeekTotals,
      deltas,
      goalCompletions,
    });
  } catch (error) {
    console.error('Dashboard week error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export const GET = withAuth(handler);
