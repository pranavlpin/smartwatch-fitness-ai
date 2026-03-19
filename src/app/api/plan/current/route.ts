import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth, type AuthenticatedRequest } from '@/lib/auth';

async function handler(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const userId = req.userId;

    const plan = await prisma.fitnessPlan.findFirst({
      where: { userId, status: 'ACTIVE' },
      include: {
        planDays: {
          include: {
            planWorkouts: {
              include: { workoutType: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { date: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!plan) {
      return NextResponse.json({ plan: null, message: 'No active plan found' });
    }

    // Enrich plan days with goal completion data
    const goalCompletions = await prisma.goalCompletion.findMany({
      where: {
        userId,
        date: {
          gte: plan.startDate,
          lte: plan.endDate,
        },
      },
    });

    const completionMap = new Map(
      goalCompletions.map((gc) => [gc.date.toISOString().split('T')[0], gc]),
    );

    const enrichedDays = plan.planDays.map((day) => ({
      ...day,
      completion: completionMap.get(day.date.toISOString().split('T')[0]) ?? null,
    }));

    return NextResponse.json({
      plan: {
        ...plan,
        planDays: enrichedDays,
      },
    });
  } catch (error) {
    console.error('Get current plan error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export const GET = withAuth(handler);
