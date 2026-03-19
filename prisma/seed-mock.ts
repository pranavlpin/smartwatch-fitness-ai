import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcryptjs';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });

const prisma = new PrismaClient({ adapter });

const DEMO_EMAIL = 'demo@fitnessplanner.dev';
const DEMO_PASSWORD = 'Demo1234!';
const DAYS_OF_DATA = 30;

function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function randomInt(min: number, max: number): number {
  return Math.floor(randomBetween(min, max + 1));
}

async function main(): Promise<void> {
  console.log('Seeding mock data...');

  // 1. Create demo user
  const passwordHash = await hash(DEMO_PASSWORD, 12);
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: {
      email: DEMO_EMAIL,
      passwordHash,
      name: 'Demo User',
      age: 30,
      weightKg: 75,
      heightCm: 178,
      gender: 'male',
      fitnessGoal: 'Build strength and improve cardio',
      activityLevel: 'INTERMEDIATE',
    },
  });
  console.log(`User: ${user.email} (${user.id})`);

  // 2. Create device
  const device = await prisma.device.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      userId: user.id,
      deviceType: 'SMARTWATCH',
      manufacturer: 'Google',
      model: 'Pixel Watch 3',
      osVersion: 'Wear OS 5',
    },
  });

  // 3. Seed workout types
  const workoutTypes = [
    { name: 'Running', category: 'CARDIO' as const },
    { name: 'Walking', category: 'CARDIO' as const },
    { name: 'Weight Training', category: 'STRENGTH' as const },
    { name: 'Yoga', category: 'FLEXIBILITY' as const },
    { name: 'Cycling', category: 'CARDIO' as const },
    { name: 'HIIT', category: 'CARDIO' as const },
  ];
  for (const wt of workoutTypes) {
    await prisma.workoutType.upsert({
      where: { name: wt.name },
      update: {},
      create: wt,
    });
  }
  const allWorkoutTypes = await prisma.workoutType.findMany();
  const wtMap = new Map(allWorkoutTypes.map((w) => [w.name, w]));

  // 4. Create fitness plan
  const startDate = new Date();
  startDate.setUTCDate(startDate.getUTCDate() - DAYS_OF_DATA);
  startDate.setUTCHours(0, 0, 0, 0);

  const endDate = new Date(startDate);
  endDate.setUTCDate(endDate.getUTCDate() + DAYS_OF_DATA - 1);

  // Clean up existing plan data for this user
  await prisma.fitnessPlan.deleteMany({ where: { userId: user.id } });
  await prisma.dailyAggregate.deleteMany({ where: { userId: user.id } });
  await prisma.goalCompletion.deleteMany({ where: { userId: user.id } });
  await prisma.aiDailySummary.deleteMany({ where: { userId: user.id } });
  await prisma.rawHealthMetric.deleteMany({ where: { userId: user.id } });
  await prisma.sleepSession.deleteMany({ where: { userId: user.id } });
  await prisma.workoutSession.deleteMany({ where: { userId: user.id } });

  const plan = await prisma.fitnessPlan.create({
    data: {
      userId: user.id,
      planName: '30-Day Strength & Cardio Builder',
      startDate,
      endDate,
      aiPrompt: 'Build strength and improve cardio',
      status: 'ACTIVE',
    },
  });

  // Weekly workout schedule: Mon(Run), Tue(Weights), Wed(Rest), Thu(HIIT), Fri(Weights), Sat(Yoga), Sun(Rest)
  const weeklySchedule: Array<{ workouts: Array<{ type: string; duration: number; intensity: 'LOW' | 'MEDIUM' | 'HIGH' }> }> = [
    { workouts: [{ type: 'Running', duration: 30, intensity: 'MEDIUM' }] }, // Mon
    { workouts: [{ type: 'Weight Training', duration: 45, intensity: 'HIGH' }] }, // Tue
    { workouts: [] }, // Wed - rest
    { workouts: [{ type: 'HIIT', duration: 25, intensity: 'HIGH' }] }, // Thu
    { workouts: [{ type: 'Weight Training', duration: 45, intensity: 'MEDIUM' }] }, // Fri
    { workouts: [{ type: 'Yoga', duration: 40, intensity: 'LOW' }] }, // Sat
    { workouts: [] }, // Sun - rest
  ];

  // Generate 30 days of data
  for (let dayOffset = 0; dayOffset < DAYS_OF_DATA; dayOffset++) {
    const date = new Date(startDate);
    date.setUTCDate(date.getUTCDate() + dayOffset);

    const dayOfWeek = date.getUTCDay(); // 0=Sun, 1=Mon...
    const scheduleIdx = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Map to 0=Mon
    const schedule = weeklySchedule[scheduleIdx];
    const isWorkoutDay = schedule.workouts.length > 0;

    // Progressive targets
    const progressMultiplier = 1 + (dayOffset / DAYS_OF_DATA) * 0.3;
    const stepTarget = Math.round(8000 * progressMultiplier);
    const calorieTarget = Math.round(2000 * progressMultiplier);

    // Create plan day
    const planDay = await prisma.planDay.create({
      data: {
        planId: plan.id,
        date,
        stepTarget,
        sleepTargetHours: 7.5,
        calorieTarget,
      },
    });

    // Create plan workouts
    for (let i = 0; i < schedule.workouts.length; i++) {
      const w = schedule.workouts[i];
      await prisma.planWorkout.create({
        data: {
          planDayId: planDay.id,
          workoutTypeId: wtMap.get(w.type)?.id,
          durationMinutes: Math.round(w.duration * progressMultiplier),
          intensity: w.intensity,
          orderIndex: i,
        },
      });
    }

    // Simulate adherence variation: good start, dip mid-plan, recovery
    let adherenceModifier = 1.0;
    if (dayOffset >= 10 && dayOffset < 20) {
      adherenceModifier = 0.65 + Math.random() * 0.2; // dip period
    } else if (dayOffset >= 20) {
      adherenceModifier = 0.85 + Math.random() * 0.15; // recovery
    } else {
      adherenceModifier = 0.8 + Math.random() * 0.2; // good start
    }

    // Generate raw health metrics (5-min intervals, 6am-11pm = 204 records)
    const actualSteps = Math.round(stepTarget * adherenceModifier);
    const stepsPerInterval = Math.max(0, Math.round(actualSteps / 204));

    for (let hour = 6; hour < 23; hour++) {
      for (let minute = 0; minute < 60; minute += 5) {
        const timestamp = new Date(date);
        timestamp.setUTCHours(hour, minute, 0, 0);

        // Vary heart rate and steps by time of day
        const isActive = (hour >= 7 && hour < 8) || (hour >= 12 && hour < 13) || (hour >= 17 && hour < 19);
        const baseHr = isActive ? randomInt(100, 150) : randomInt(60, 80);
        const intervalSteps = isActive ? randomInt(stepsPerInterval, stepsPerInterval * 3) : randomInt(0, stepsPerInterval);

        await prisma.rawHealthMetric.create({
          data: {
            userId: user.id,
            deviceId: device.id,
            timestamp,
            steps: intervalSteps,
            heartRate: baseHr,
            calories: intervalSteps * 0.04,
            activeMinutes: isActive ? 1 : 0,
            spo2: randomBetween(95, 100),
          },
        });
      }
    }

    // Sleep session (previous night)
    const sleepDuration = adherenceModifier > 0.8 ? randomBetween(6.5, 8.5) : randomBetween(5, 7);
    const sleepStart = new Date(date);
    sleepStart.setUTCDate(sleepStart.getUTCDate() - 1);
    sleepStart.setUTCHours(randomInt(22, 23), randomInt(0, 59), 0, 0);

    const sleepEnd = new Date(sleepStart);
    sleepEnd.setUTCMinutes(sleepEnd.getUTCMinutes() + Math.round(sleepDuration * 60));

    await prisma.sleepSession.create({
      data: {
        userId: user.id,
        startTime: sleepStart,
        endTime: sleepEnd,
        durationMinutes: Math.round(sleepDuration * 60),
        sleepStageLight: Math.round(sleepDuration * 60 * 0.45),
        sleepStageDeep: Math.round(sleepDuration * 60 * 0.2),
        sleepStageRem: Math.round(sleepDuration * 60 * 0.25),
        sleepScore: Math.round(sleepDuration / 8 * 85 + Math.random() * 10),
      },
    });

    // Workout sessions (only on workout days, sometimes skipped during dip)
    if (isWorkoutDay && Math.random() < adherenceModifier) {
      for (const w of schedule.workouts) {
        const workoutStart = new Date(date);
        workoutStart.setUTCHours(17, 0, 0, 0);
        const workoutEnd = new Date(workoutStart);
        workoutEnd.setUTCMinutes(workoutEnd.getUTCMinutes() + w.duration);

        await prisma.workoutSession.create({
          data: {
            userId: user.id,
            workoutTypeId: wtMap.get(w.type)?.id,
            workoutType: w.type,
            startTime: workoutStart,
            endTime: workoutEnd,
            durationMinutes: w.duration,
            caloriesBurned: w.duration * randomBetween(6, 12),
            avgHeartRate: randomInt(120, 155),
            maxHeartRate: randomInt(155, 185),
          },
        });
      }
    }

    // Daily aggregate
    const totalCalories = actualSteps * 0.04 + (isWorkoutDay ? randomBetween(200, 500) : 0);
    const activeMin = isWorkoutDay ? randomBetween(30, 90) : randomBetween(10, 40);
    const avgHr = randomInt(65, 85);

    await prisma.dailyAggregate.create({
      data: {
        userId: user.id,
        date,
        totalSteps: actualSteps,
        avgHr,
        maxHr: avgHr + randomInt(50, 80),
        minHr: avgHr - randomInt(5, 15),
        sleepHours: sleepDuration,
        activeMinutes: activeMin,
        calories: totalCalories,
      },
    });

    // Goal completion
    const workoutSessions = isWorkoutDay && Math.random() < adherenceModifier ? schedule.workouts.length : 0;
    await prisma.goalCompletion.create({
      data: {
        userId: user.id,
        date,
        stepGoalMet: actualSteps >= stepTarget,
        sleepGoalMet: sleepDuration >= 7,
        workoutGoalMet: workoutSessions >= schedule.workouts.length,
      },
    });

    // Adherence scores
    const stepAdh = Math.min(Math.round((actualSteps / stepTarget) * 100), 100);
    const sleepAdh = Math.max(0, Math.round(100 - (Math.abs(sleepDuration - 7.5) / 7.5) * 100));
    const calAdh = Math.min(Math.round((totalCalories / calorieTarget) * 100), 100);
    const workoutAdh = schedule.workouts.length > 0
      ? Math.round((workoutSessions / schedule.workouts.length) * 100)
      : 100;
    const overallAdh = Math.round(stepAdh * 0.25 + workoutAdh * 0.35 + sleepAdh * 0.25 + calAdh * 0.15);

    await prisma.planAdherenceScore.create({
      data: {
        userId: user.id,
        planId: plan.id,
        date,
        stepAdherence: stepAdh,
        sleepAdherence: sleepAdh,
        calorieAdherence: calAdh,
        workoutAdherence: workoutAdh,
        overallAdherence: overallAdh,
        deviations: [],
      },
    });

    // AI daily summary
    await prisma.aiDailySummary.create({
      data: {
        userId: user.id,
        date,
        recoveryScore: Math.round(sleepDuration >= 7 ? 70 + Math.random() * 25 : 35 + Math.random() * 30),
        fatigueScore: Math.round(activeMin > 60 ? 50 + Math.random() * 30 : 15 + Math.random() * 30),
        aiSummary: `Day ${dayOffset + 1}: ${actualSteps} steps, ${sleepDuration.toFixed(1)}h sleep, ${Math.round(activeMin)}min active. ${overallAdh >= 80 ? 'Great day!' : overallAdh >= 60 ? 'Decent effort.' : 'Room for improvement.'}`,
        recommendations: [
          sleepDuration < 7 ? 'Prioritize sleep tonight' : 'Sleep is on track',
          actualSteps < stepTarget ? 'Try a short walk to hit your step goal' : 'Steps looking good',
        ],
      },
    });

    if (dayOffset % 5 === 0) {
      console.log(`  Day ${dayOffset + 1}/${DAYS_OF_DATA} seeded...`);
    }
  }

  // Create mock plan adjustments
  const midDate = new Date(startDate);
  midDate.setUTCDate(midDate.getUTCDate() + 15);

  await prisma.aiPlanAdjustment.create({
    data: {
      planId: plan.id,
      date: midDate,
      adjustmentReason: 'Consistent underperformance detected. Reducing workout intensity.',
      oldPlanJson: { note: 'original plan snapshot' },
      newPlanJson: { note: 'adjusted plan with lower intensity' },
      accepted: true,
      respondedAt: new Date(),
    },
  });

  const recentDate = new Date();
  recentDate.setUTCDate(recentDate.getUTCDate() - 2);
  recentDate.setUTCHours(0, 0, 0, 0);

  await prisma.aiPlanAdjustment.create({
    data: {
      planId: plan.id,
      date: recentDate,
      adjustmentReason: 'Sleep deficit detected over the last 3 days. Suggesting recovery day.',
      oldPlanJson: { note: 'current plan' },
      newPlanJson: { note: 'plan with added recovery day' },
      accepted: false,
      respondedAt: null, // pending
    },
  });

  console.log(`\nMock data seeded successfully!`);
  console.log(`  User: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  ${DAYS_OF_DATA} days of health data`);
  console.log(`  ${DAYS_OF_DATA * 204} raw health metric records`);
  console.log(`  Plan: ${plan.planName}`);
}

main()
  .catch((e: unknown) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
