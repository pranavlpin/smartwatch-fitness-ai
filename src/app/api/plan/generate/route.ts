import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth, type AuthenticatedRequest } from '@/lib/auth';
import { planGenerateSchema } from '@/lib/validators';
import { generateFitnessPlan } from '@/lib/ai';
import { daysAgoUTC } from '@/lib/utils';

async function handler(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const body: unknown = await req.json();
    const parsed = planGenerateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.issues },
        { status: 400 },
      );
    }

    const { goal, durationDays, excludedWorkoutTypes } = parsed.data;
    const userId = req.userId;

    // Fetch user profile
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        age: true,
        weightKg: true,
        heightCm: true,
        fitnessGoal: true,
        activityLevel: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Fetch last 7 days of aggregates
    const recentData = await prisma.dailyAggregate.findMany({
      where: {
        userId,
        date: { gte: daysAgoUTC(7) },
      },
      orderBy: { date: 'asc' },
    });

    // Cancel any existing active plans
    await prisma.fitnessPlan.updateMany({
      where: { userId, status: 'ACTIVE' },
      data: { status: 'CANCELLED' },
    });

    // Generate AI plan
    const aiPlan = await generateFitnessPlan(
      user,
      recentData,
      goal,
      durationDays,
      excludedWorkoutTypes,
    );

    // Create plan in a transaction
    const startDate = new Date();
    startDate.setUTCHours(0, 0, 0, 0);

    const plan = await prisma.$transaction(async (tx) => {
      const fitnessPlan = await tx.fitnessPlan.create({
        data: {
          userId,
          planName: aiPlan.planName,
          startDate,
          endDate: new Date(startDate.getTime() + (durationDays - 1) * 24 * 60 * 60 * 1000),
          aiPrompt: goal,
          planJson: aiPlan as unknown as Record<string, unknown>,
          status: 'ACTIVE',
        },
      });

      // Create plan days and workouts
      for (const day of aiPlan.days) {
        const dayDate = new Date(startDate.getTime() + (day.dayNumber - 1) * 24 * 60 * 60 * 1000);

        const planDay = await tx.planDay.create({
          data: {
            planId: fitnessPlan.id,
            date: dayDate,
            stepTarget: day.stepTarget,
            sleepTargetHours: day.sleepTargetHours,
            calorieTarget: day.calorieTarget,
          },
        });

        // Create workouts for this day
        for (let i = 0; i < day.workouts.length; i++) {
          const workout = day.workouts[i];

          // Try to find matching workout type
          const workoutType = await tx.workoutType.findFirst({
            where: {
              name: { contains: workout.workoutType, mode: 'insensitive' },
            },
          });

          await tx.planWorkout.create({
            data: {
              planDayId: planDay.id,
              workoutTypeId: workoutType?.id,
              durationMinutes: workout.durationMinutes,
              intensity: workout.intensity,
              targetHrZone: workout.targetHrZone,
              sets: workout.sets,
              reps: workout.reps,
              notes: workout.notes,
              orderIndex: i,
            },
          });
        }
      }

      return fitnessPlan;
    });

    // Fetch the complete plan with nested data
    const completePlan = await prisma.fitnessPlan.findUnique({
      where: { id: plan.id },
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
    });

    return NextResponse.json(completePlan, { status: 201 });
  } catch (error) {
    console.error('Plan generation error:', error);
    return NextResponse.json({ error: 'Failed to generate plan' }, { status: 500 });
  }
}

export const POST = withAuth(handler);
