import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth, type AuthenticatedRequest } from '@/lib/auth';

async function handler(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const userId = req.userId;

    // Get upcoming reminders for the user's active plan
    const activePlan = await prisma.fitnessPlan.findFirst({
      where: { userId, status: 'ACTIVE' },
      select: { id: true },
    });

    if (!activePlan) {
      return NextResponse.json({ reminders: [] });
    }

    const now = new Date();
    const reminders = await prisma.planReminder.findMany({
      where: {
        enabled: true,
        sent: false,
        reminderTime: { gte: now },
        planWorkout: {
          planDay: {
            plan: {
              id: activePlan.id,
              userId,
            },
          },
        },
      },
      include: {
        planWorkout: {
          include: {
            workoutType: true,
            planDay: {
              select: { date: true },
            },
          },
        },
      },
      orderBy: { reminderTime: 'asc' },
      take: 50,
    });

    return NextResponse.json({ reminders });
  } catch (error) {
    console.error('Get reminders error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export const GET = withAuth(handler);
