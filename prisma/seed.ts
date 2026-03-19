import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const WORKOUT_TYPES = [
  // Cardio
  { name: 'Running', category: 'CARDIO' as const },
  { name: 'Walking', category: 'CARDIO' as const },
  { name: 'Cycling', category: 'CARDIO' as const },
  { name: 'Swimming', category: 'CARDIO' as const },
  { name: 'HIIT', category: 'CARDIO' as const },
  { name: 'Jump Rope', category: 'CARDIO' as const },
  { name: 'Rowing', category: 'CARDIO' as const },
  { name: 'Elliptical', category: 'CARDIO' as const },
  { name: 'Stair Climbing', category: 'CARDIO' as const },
  // Strength
  { name: 'Weight Training', category: 'STRENGTH' as const },
  { name: 'Bodyweight', category: 'STRENGTH' as const },
  { name: 'Resistance Bands', category: 'STRENGTH' as const },
  { name: 'Kettlebell', category: 'STRENGTH' as const },
  { name: 'Powerlifting', category: 'STRENGTH' as const },
  // Flexibility
  { name: 'Yoga', category: 'FLEXIBILITY' as const },
  { name: 'Stretching', category: 'FLEXIBILITY' as const },
  { name: 'Pilates', category: 'FLEXIBILITY' as const },
  // Balance
  { name: 'Tai Chi', category: 'BALANCE' as const },
  { name: 'Balance Training', category: 'BALANCE' as const },
];

async function main(): Promise<void> {
  console.log('Seeding workout types...');

  for (const wt of WORKOUT_TYPES) {
    await prisma.workoutType.upsert({
      where: { name: wt.name },
      update: { category: wt.category },
      create: { name: wt.name, category: wt.category },
    });
  }

  console.log(`Seeded ${WORKOUT_TYPES.length} workout types.`);
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
