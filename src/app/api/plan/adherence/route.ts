import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth, type AuthenticatedRequest } from '@/lib/auth';

async function handler(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const userId = req.userId;
    const url = new URL(req.url);
    const planId = url.searchParams.get('planId');

    // Find target plan
    let plan;
    if (planId) {
      plan = await prisma.fitnessPlan.findFirst({
        where: { id: planId, userId },
        select: { id: true, planName: true, startDate: true, endDate: true },
      });
    } else {
      plan = await prisma.fitnessPlan.findFirst({
        where: { userId, status: 'ACTIVE' },
        select: { id: true, planName: true, startDate: true, endDate: true },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (!plan) {
      return NextResponse.json({ adherence: null, message: 'No active plan found' });
    }

    // Get all adherence scores for this plan
    const dailyScores = await prisma.planAdherenceScore.findMany({
      where: { userId, planId: plan.id },
      orderBy: { date: 'asc' },
    });

    // Compute overall plan adherence
    const overallPlanAdherence = dailyScores.length > 0
      ? Math.round(
          dailyScores.reduce((sum, s) => sum + s.overallAdherence, 0) / dailyScores.length,
        )
      : 0;

    // Get pending adjustments (respondedAt is null)
    const pendingAdjustments = await prisma.aiPlanAdjustment.findMany({
      where: { planId: plan.id, respondedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      planId: plan.id,
      planName: plan.planName,
      overallPlanAdherence,
      dailyScores: dailyScores.map((s) => ({
        date: s.date.toISOString().split('T')[0],
        stepAdherence: s.stepAdherence,
        sleepAdherence: s.sleepAdherence,
        calorieAdherence: s.calorieAdherence,
        workoutAdherence: s.workoutAdherence,
        overallAdherence: s.overallAdherence,
        deviations: s.deviations,
      })),
      pendingAdjustments: pendingAdjustments.map((a) => ({
        id: a.id,
        date: a.date.toISOString().split('T')[0],
        adjustmentReason: a.adjustmentReason,
        newPlanJson: a.newPlanJson,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('Adherence endpoint error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export const GET = withAuth(handler);
