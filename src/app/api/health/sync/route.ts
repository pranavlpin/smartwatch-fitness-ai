import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { withAuth, type AuthenticatedRequest } from '@/lib/auth';
import { healthSyncSchema } from '@/lib/validators';
import { calculatePostSyncStatus } from '@/lib/post-sync';

async function handler(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const body: unknown = await req.json();
    const parsed = healthSyncSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.issues },
        { status: 400 },
      );
    }

    const { deviceId, metrics } = parsed.data;
    const userId = req.userId;

    // Validate device belongs to user if provided
    if (deviceId) {
      const device = await prisma.device.findFirst({
        where: { id: deviceId, userId },
      });
      if (!device) {
        return NextResponse.json({ error: 'Device not found or not owned by user' }, { status: 400 });
      }
    }

    // Batch upsert with idempotency on (userId, timestamp)
    let synced = 0;
    const errors: Array<{ index: number; error: string }> = [];

    // Process in chunks of 50 for DB efficiency
    const CHUNK_SIZE = 50;
    for (let i = 0; i < metrics.length; i += CHUNK_SIZE) {
      const chunk = metrics.slice(i, i + CHUNK_SIZE);

      const promises = chunk.map(async (metric, chunkIdx) => {
        try {
          await prisma.rawHealthMetric.upsert({
            where: {
              userId_timestamp: {
                userId,
                timestamp: new Date(metric.timestamp),
              },
            },
            update: {
              steps: metric.steps,
              heartRate: metric.heartRate,
              calories: metric.calories,
              distanceM: metric.distanceM,
              activeMinutes: metric.activeMinutes,
              floorsClimbed: metric.floorsClimbed,
              stressScore: metric.stressScore,
              spo2: metric.spo2,
              skinTemperature: metric.skinTemperature,
              batteryLevel: metric.batteryLevel,
              deviceId: deviceId ?? undefined,
            },
            create: {
              userId,
              deviceId: deviceId ?? undefined,
              timestamp: new Date(metric.timestamp),
              steps: metric.steps,
              heartRate: metric.heartRate,
              calories: metric.calories,
              distanceM: metric.distanceM,
              activeMinutes: metric.activeMinutes,
              floorsClimbed: metric.floorsClimbed,
              stressScore: metric.stressScore,
              spo2: metric.spo2,
              skinTemperature: metric.skinTemperature,
              batteryLevel: metric.batteryLevel,
            },
          });
          synced++;
        } catch (err) {
          errors.push({
            index: i + chunkIdx,
            error: err instanceof Error ? err.message : 'Unknown error',
          });
        }
      });

      await Promise.all(promises);
    }

    // Update device last_sync_at
    if (deviceId) {
      await prisma.device.update({
        where: { id: deviceId },
        data: { lastSyncAt: new Date() },
      });
    }

    // Post-sync: calculate plan adherence and generate motivational message
    let planStatus = null;
    if (synced > 0) {
      try {
        planStatus = await calculatePostSyncStatus(userId);
      } catch (err) {
        console.error('Post-sync status calculation error:', err);
        // Non-fatal: still return sync results even if plan status fails
      }
    }

    return NextResponse.json({ synced, errors, planStatus });
  } catch (error) {
    console.error('Health sync error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export const POST = withAuth(handler);
