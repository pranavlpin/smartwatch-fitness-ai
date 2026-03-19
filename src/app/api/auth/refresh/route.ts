import { NextRequest, NextResponse } from 'next/server';
import { verifyRefreshToken, signAccessToken, signRefreshToken } from '@/lib/auth';
import { z } from 'zod/v4';

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body: unknown = await req.json();
    const parsed = refreshSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.issues },
        { status: 400 },
      );
    }

    const { refreshToken } = parsed.data;

    const payload = await verifyRefreshToken(refreshToken);

    // Issue new token pair (token rotation)
    const newAccessToken = await signAccessToken({
      userId: payload.userId,
      email: payload.email,
    });
    const newRefreshToken = await signRefreshToken({
      userId: payload.userId,
      email: payload.email,
    });

    return NextResponse.json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch {
    return NextResponse.json(
      { error: 'Invalid or expired refresh token' },
      { status: 401 },
    );
  }
}
