import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth, type AuthenticatedRequest } from '@/lib/auth';
import { adherenceAdjustSchema } from '@/lib/validators';
import { todayUTC } from '@/lib/utils';

async function handler(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const body: unknown = await req.json();
    const parsed = adherenceAdjustSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.issues },
        { status: 400 },
      );
    }

    const { adjustmentId, accepted } = parsed.data;
    const userId = req.userId;

    // Find the adjustment and verify ownership
    const adjustment = await prisma.aiPlanAdjustment.findFirst({
      where: { id: adjustmentId },
      include: { plan: { select: { id: true, userId: true } } },
    });

    if (!adjustment || adjustment.plan.userId !== userId) {
      return NextResponse.json({ error: 'Adjustment not found' }, { status: 404 });
    }

    if (adjustment.respondedAt) {
      return NextResponse.json({ error: 'Adjustment already responded to' }, { status: 409 });
    }

    if (accepted) {
      // Apply the adjustment in a transaction
      await prisma.$transaction(async (tx) => {
        // Mark adjustment as accepted
        await tx.aiPlanAdjustment.update({
          where: { id: adjustmentId },
          data: { accepted: true, respondedAt: new Date() },
        });

        // Update future plan days/workouts from newPlanJson
        const newPlan = adjustment.newPlanJson as { days?: Array<{
          dayNumber: number;
          stepTarget?: number;
          sleepTargetHours?: number;
          calorieTarget?: number;
          workouts?: Array<{
            workoutType: string;
            durationMinutes: number;
            intensity: string;
            sets?: number;
            reps?: number;
            notes?: string;
          }>;
        }> } | null;

        if (newPlan?.days) {
          const today = todayUTC();

          // Delete future plan days (and cascade-delete their workouts)
          await tx.planDay.deleteMany({
            where: { planId: adjustment.planId, date: { gte: today } },
          });

          // Get plan start date to calculate new day dates
          const plan = await tx.fitnessPlan.findUnique({
            where: { id: adjustment.planId },
            select: { startDate: true },
          });

          if (plan) {
            for (const day of newPlan.days) {
              const dayDate = new Date(plan.startDate);
              dayDate.setUTCDate(dayDate.getUTCDate() + day.dayNumber - 1);

              // Only create future days
              if (dayDate >= today) {
                const planDay = await tx.planDay.create({
                  data: {
                    planId: adjustment.planId,
                    date: dayDate,
                    stepTarget: day.stepTarget ?? 8000,
                    sleepTargetHours: day.sleepTargetHours ?? 7,
                    calorieTarget: day.calorieTarget ?? 2000,
                  },
                });

                if (day.workouts) {
                  for (let i = 0; i < day.workouts.length; i++) {
                    const w = day.workouts[i];
                    const workoutType = await tx.workoutType.findFirst({
                      where: { name: { contains: w.workoutType, mode: 'insensitive' } },
                    });

                    await tx.planWorkout.create({
                      data: {
                        planDayId: planDay.id,
                        workoutTypeId: workoutType?.id,
                        durationMinutes: w.durationMinutes,
                        intensity: (w.intensity as 'LOW' | 'MEDIUM' | 'HIGH') ?? 'MEDIUM',
                        sets: w.sets,
                        reps: w.reps,
                        notes: w.notes,
                        orderIndex: i,
                      },
                    });
                  }
                }
              }
            }
          }

          // Update plan's planJson
          await tx.fitnessPlan.update({
            where: { id: adjustment.planId },
            data: { planJson: newPlan as unknown as Record<string, unknown> },
          });
        }
      });

      return NextResponse.json({
        adjustmentId,
        accepted: true,
        message: 'Plan adjusted successfully',
      });
    } else {
      // Reject the adjustment
      await prisma.aiPlanAdjustment.update({
        where: { id: adjustmentId },
        data: { accepted: false, respondedAt: new Date() },
      });

      return NextResponse.json({
        adjustmentId,
        accepted: false,
        message: 'Adjustment rejected',
      });
    }
  } catch (error) {
    console.error('Adherence adjust error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export const POST = withAuth(handler);
