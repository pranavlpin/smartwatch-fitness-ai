import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth, type AuthenticatedRequest } from '@/lib/auth';
import { z } from 'zod/v4';

const createDeviceSchema = z.object({
  deviceType: z.string().min(1, 'Device type is required'),
  manufacturer: z.string().optional(),
  model: z.string().optional(),
  osVersion: z.string().optional(),
});

async function handleGet(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const devices = await prisma.device.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ devices });
  } catch (error) {
    console.error('List devices error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function handlePost(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const body: unknown = await req.json();
    const parsed = createDeviceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.issues },
        { status: 400 },
      );
    }

    const { deviceType, manufacturer, model, osVersion } = parsed.data;

    const device = await prisma.device.create({
      data: {
        userId: req.userId,
        deviceType,
        manufacturer,
        model,
        osVersion,
      },
    });

    return NextResponse.json({ device }, { status: 201 });
  } catch (error) {
    console.error('Create device error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export const GET = withAuth(handleGet);
export const POST = withAuth(handlePost);
