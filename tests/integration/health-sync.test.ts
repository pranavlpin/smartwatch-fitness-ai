import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/prisma-mock';
import { createHealthSyncPayload } from '../factories/health-factory';
import { createMockDevice } from '../factories/device-factory';
import { signAccessToken } from '@/lib/auth';

// ── Mocks ───────────────────────────────────────
let mockPrisma: MockPrismaClient;

vi.mock('@/lib/db', () => {
  const client = createMockPrismaClient();
  mockPrisma = client;
  return { prisma: client };
});

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    set: vi.fn(),
    delete: vi.fn(),
    get: vi.fn(),
  })),
}));

// ── Helpers ─────────────────────────────────────
async function makeAuthenticatedSyncRequest(
  body: unknown,
  userId: string = 'user-1',
): Promise<Response> {
  const { POST } = await import('@/app/api/health/sync/route');
  const token = await signAccessToken({ userId, email: 'test@test.com' });

  const req = new NextRequest(new URL('http://localhost:3000/api/health/sync'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  req.cookies.set('access_token', token);

  return POST(req);
}

// ── Tests ───────────────────────────────────────
describe('Health Sync API — POST /api/health/sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.rawHealthMetric.upsert.mockResolvedValue({});
    mockPrisma.device.update.mockResolvedValue({});
  });

  it('should sync a batch of metrics and return synced count', async () => {
    const payload = createHealthSyncPayload(10);

    const response = await makeAuthenticatedSyncRequest(payload);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.synced).toBe(10);
    expect(body.errors).toHaveLength(0);
    expect(mockPrisma.rawHealthMetric.upsert).toHaveBeenCalledTimes(10);
  });

  it('should handle idempotent upserts (same timestamps)', async () => {
    const payload = createHealthSyncPayload(5);

    // Both calls should succeed — upserts handle duplicates
    const response1 = await makeAuthenticatedSyncRequest(payload);
    const response2 = await makeAuthenticatedSyncRequest(payload);

    expect(response1.status).toBe(200);
    expect(response2.status).toBe(200);
  });

  it('should validate device belongs to user when deviceId is provided', async () => {
    const device = createMockDevice({ userId: 'user-1' });
    const payload = {
      deviceId: device.id,
      metrics: [{ timestamp: '2025-06-15T08:00:00Z', steps: 100 }],
    };

    // Device NOT found for this user
    mockPrisma.device.findFirst.mockResolvedValue(null);

    const response = await makeAuthenticatedSyncRequest(payload);

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toContain('Device not found');
  });

  it('should accept sync with valid device and update lastSyncAt', async () => {
    const device = createMockDevice({ userId: 'user-1' });
    const payload = {
      deviceId: device.id,
      metrics: [{ timestamp: '2025-06-15T08:00:00Z', steps: 100 }],
    };

    mockPrisma.device.findFirst.mockResolvedValue(device);

    const response = await makeAuthenticatedSyncRequest(payload);

    expect(response.status).toBe(200);
    expect(mockPrisma.device.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: device.id },
        data: expect.objectContaining({ lastSyncAt: expect.any(Date) }),
      }),
    );
  });

  it('should return 401 when not authenticated', async () => {
    const { POST } = await import('@/app/api/health/sync/route');

    const req = new NextRequest(new URL('http://localhost:3000/api/health/sync'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createHealthSyncPayload(1)),
    });

    const response = await POST(req);

    expect(response.status).toBe(401);
  });

  it('should return 400 for invalid payload', async () => {
    const response = await makeAuthenticatedSyncRequest({ metrics: [] });

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('Validation failed');
  });

  it('should reject payload with more than 500 metrics', async () => {
    const payload = createHealthSyncPayload(501);

    const response = await makeAuthenticatedSyncRequest(payload);

    expect(response.status).toBe(400);
  });

  it('should process metrics in chunks and report partial errors', async () => {
    const payload = createHealthSyncPayload(5);

    // Make the 3rd upsert fail
    let callCount = 0;
    mockPrisma.rawHealthMetric.upsert.mockImplementation(async () => {
      callCount++;
      if (callCount === 3) {
        throw new Error('DB constraint violation');
      }
      return {};
    });

    const response = await makeAuthenticatedSyncRequest(payload);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.synced).toBe(4);
    expect(body.errors).toHaveLength(1);
    expect(body.errors[0].error).toContain('DB constraint violation');
  });

  it('should pass correct userId to upsert calls', async () => {
    const payload = createHealthSyncPayload(1);

    await makeAuthenticatedSyncRequest(payload, 'specific-user-id');

    const upsertArg = mockPrisma.rawHealthMetric.upsert.mock.calls[0][0];
    expect(upsertArg.where.userId_timestamp.userId).toBe('specific-user-id');
    expect(upsertArg.create.userId).toBe('specific-user-id');
  });

  it('should handle metrics with all optional fields', async () => {
    const payload = {
      metrics: [
        {
          timestamp: '2025-06-15T08:00:00Z',
          steps: 250,
          heartRate: 80,
          calories: 15.5,
          distanceM: 300,
          activeMinutes: 5,
          floorsClimbed: 2,
          stressScore: 45,
          spo2: 98,
          skinTemperature: 36.5,
          batteryLevel: 85,
        },
      ],
    };

    const response = await makeAuthenticatedSyncRequest(payload);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.synced).toBe(1);
  });
});
