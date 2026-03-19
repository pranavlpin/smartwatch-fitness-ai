import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { hashPassword, setAuthCookies } from '@/lib/auth';
import { registerSchema } from '@/lib/validators';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body: unknown = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.issues },
        { status: 400 },
      );
    }

    const { email, password, name, age, weightKg, heightCm, gender, fitnessGoal, activityLevel } =
      parsed.data;

    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: 'Email already registered' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        age,
        weightKg,
        heightCm,
        gender,
        fitnessGoal,
        activityLevel: activityLevel ?? 'BEGINNER',
      },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    });

    const { accessToken, refreshToken } = await setAuthCookies(user.id, user.email);

    return NextResponse.json(
      { user, accessToken, refreshToken },
      { status: 201 },
    );
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
