import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  withAuth,
  type AuthenticatedHandler,
} from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { registerSchema, loginSchema, healthSyncSchema, planGenerateSchema } from '@/lib/validators';

// ──────────────────────────────────────────────
// Password Hashing Tests
// ──────────────────────────────────────────────
describe('Password Hashing', () => {
  it('should hash a password and produce a bcrypt hash', async () => {
    const password = 'MySecurePassword123!';
    const hashed = await hashPassword(password);

    expect(hashed).toBeDefined();
    expect(hashed).not.toBe(password);
    expect(hashed.startsWith('$2')).toBe(true);
  });

  it('should produce different hashes for the same password (salt)', async () => {
    const password = 'SamePassword!';
    const hash1 = await hashPassword(password);
    const hash2 = await hashPassword(password);

    expect(hash1).not.toBe(hash2);
  });

  it('should verify a correct password', async () => {
    const password = 'CorrectPassword123';
    const hashed = await hashPassword(password);
    const isValid = await verifyPassword(password, hashed);

    expect(isValid).toBe(true);
  });

  it('should reject an incorrect password', async () => {
    const password = 'CorrectPassword123';
    const hashed = await hashPassword(password);
    const isValid = await verifyPassword('WrongPassword!', hashed);

    expect(isValid).toBe(false);
  });

  it('should reject an empty password against a hash', async () => {
    const hashed = await hashPassword('SomePassword');
    const isValid = await verifyPassword('', hashed);

    expect(isValid).toBe(false);
  });
});

// ──────────────────────────────────────────────
// JWT Token Tests
// ──────────────────────────────────────────────
describe('JWT Tokens', () => {
  const payload = { userId: 'user-123', email: 'test@example.com' };

  describe('signAccessToken', () => {
    it('should generate a valid JWT string', async () => {
      const token = await signAccessToken(payload);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      // JWTs have 3 dot-separated segments
      expect(token.split('.').length).toBe(3);
    });

    it('should be verifiable with verifyAccessToken', async () => {
      const token = await signAccessToken(payload);
      const decoded = await verifyAccessToken(token);

      expect(decoded.userId).toBe(payload.userId);
      expect(decoded.email).toBe(payload.email);
    });

    it('should not be verifiable with verifyRefreshToken', async () => {
      const token = await signAccessToken(payload);

      await expect(verifyRefreshToken(token)).rejects.toThrow();
    });
  });

  describe('signRefreshToken', () => {
    it('should generate a valid JWT string', async () => {
      const token = await signRefreshToken(payload);

      expect(token).toBeDefined();
      expect(token.split('.').length).toBe(3);
    });

    it('should be verifiable with verifyRefreshToken', async () => {
      const token = await signRefreshToken(payload);
      const decoded = await verifyRefreshToken(token);

      expect(decoded.userId).toBe(payload.userId);
      expect(decoded.email).toBe(payload.email);
    });

    it('should not be verifiable with verifyAccessToken', async () => {
      const token = await signRefreshToken(payload);

      await expect(verifyAccessToken(token)).rejects.toThrow();
    });
  });

  describe('Token expiration', () => {
    it('should include expiration in access tokens', async () => {
      const token = await signAccessToken(payload);
      const decoded = await verifyAccessToken(token);

      expect(decoded.exp).toBeDefined();
      // Access tokens expire in 15 minutes
      const expiresIn = decoded.exp! - Math.floor(Date.now() / 1000);
      expect(expiresIn).toBeGreaterThan(0);
      expect(expiresIn).toBeLessThanOrEqual(15 * 60 + 5); // 15 min + buffer
    });

    it('should include expiration in refresh tokens', async () => {
      const token = await signRefreshToken(payload);
      const decoded = await verifyRefreshToken(token);

      expect(decoded.exp).toBeDefined();
      // Refresh tokens expire in 7 days
      const expiresIn = decoded.exp! - Math.floor(Date.now() / 1000);
      expect(expiresIn).toBeGreaterThan(0);
      expect(expiresIn).toBeLessThanOrEqual(7 * 24 * 60 * 60 + 5);
    });
  });

  describe('Invalid tokens', () => {
    it('should reject a tampered token', async () => {
      const token = await signAccessToken(payload);
      const tampered = token.slice(0, -5) + 'XXXXX';

      await expect(verifyAccessToken(tampered)).rejects.toThrow();
    });

    it('should reject a garbage string', async () => {
      await expect(verifyAccessToken('not-a-jwt')).rejects.toThrow();
    });

    it('should reject an empty string', async () => {
      await expect(verifyAccessToken('')).rejects.toThrow();
    });
  });
});

// ──────────────────────────────────────────────
// withAuth Middleware Tests
// ──────────────────────────────────────────────
describe('withAuth Middleware', () => {
  const mockHandler: AuthenticatedHandler = vi.fn(async (req) => {
    return NextResponse.json({ userId: req.userId, email: req.userEmail });
  });

  beforeEach(() => {
    vi.mocked(mockHandler).mockClear();
  });

  it('should return 401 when no access token is present', async () => {
    const wrappedHandler = withAuth(mockHandler);
    const req = new NextRequest(new URL('http://localhost:3000/api/test'));

    const response = await wrappedHandler(req);

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error).toBe('Authentication required');
    expect(mockHandler).not.toHaveBeenCalled();
  });

  it('should call handler with userId when access token is valid', async () => {
    const wrappedHandler = withAuth(mockHandler);
    const token = await signAccessToken({ userId: 'user-1', email: 'test@test.com' });
    const req = new NextRequest(new URL('http://localhost:3000/api/test'));
    req.cookies.set('access_token', token);

    const response = await wrappedHandler(req);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.userId).toBe('user-1');
    expect(body.email).toBe('test@test.com');
    expect(mockHandler).toHaveBeenCalledOnce();
  });

  it('should refresh using refresh token when access token is invalid', async () => {
    const wrappedHandler = withAuth(mockHandler);
    const refreshToken = await signRefreshToken({ userId: 'user-2', email: 'refresh@test.com' });
    const req = new NextRequest(new URL('http://localhost:3000/api/test'));
    req.cookies.set('access_token', 'invalid-token');
    req.cookies.set('refresh_token', refreshToken);

    const response = await wrappedHandler(req);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.userId).toBe('user-2');
    // Should set a new access token cookie
    const setCookie = response.cookies.get('access_token');
    expect(setCookie).toBeDefined();
  });

  it('should return 401 when both tokens are invalid', async () => {
    const wrappedHandler = withAuth(mockHandler);
    const req = new NextRequest(new URL('http://localhost:3000/api/test'));
    req.cookies.set('access_token', 'bad-access');
    req.cookies.set('refresh_token', 'bad-refresh');

    const response = await wrappedHandler(req);

    expect(response.status).toBe(401);
    expect(mockHandler).not.toHaveBeenCalled();
  });

  it('should return 401 when access token is expired and no refresh token', async () => {
    const wrappedHandler = withAuth(mockHandler);
    const req = new NextRequest(new URL('http://localhost:3000/api/test'));
    req.cookies.set('access_token', 'expired-token');

    const response = await wrappedHandler(req);

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error).toBe('Token expired');
  });
});

// ──────────────────────────────────────────────
// Validator Tests
// ──────────────────────────────────────────────
describe('Validators', () => {
  describe('registerSchema', () => {
    it('should accept valid registration data', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'SecurePass123!',
        name: 'Test User',
        age: 25,
        activityLevel: 'BEGINNER',
      });
      expect(result.success).toBe(true);
    });

    it('should accept minimal registration (email + password only)', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'longpassword',
      });
      expect(result.success).toBe(true);
    });

    it('should reject invalid email', () => {
      const result = registerSchema.safeParse({
        email: 'not-an-email',
        password: 'SecurePass123!',
      });
      expect(result.success).toBe(false);
    });

    it('should reject short password (< 8 chars)', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'short',
      });
      expect(result.success).toBe(false);
    });

    it('should reject age below 13', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'SecurePass123!',
        age: 10,
      });
      expect(result.success).toBe(false);
    });

    it('should reject age above 120', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'SecurePass123!',
        age: 150,
      });
      expect(result.success).toBe(false);
    });

    it('should reject invalid activity level', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'SecurePass123!',
        activityLevel: 'EXPERT',
      });
      expect(result.success).toBe(false);
    });

    it('should reject negative weight', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'SecurePass123!',
        weightKg: -5,
      });
      expect(result.success).toBe(false);
    });
  });

  describe('loginSchema', () => {
    it('should accept valid login data', () => {
      const result = loginSchema.safeParse({
        email: 'user@example.com',
        password: 'anything',
      });
      expect(result.success).toBe(true);
    });

    it('should reject missing password', () => {
      const result = loginSchema.safeParse({
        email: 'user@example.com',
        password: '',
      });
      expect(result.success).toBe(false);
    });

    it('should reject invalid email', () => {
      const result = loginSchema.safeParse({
        email: 'bad',
        password: 'password',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('healthSyncSchema', () => {
    it('should accept valid health sync payload', () => {
      const result = healthSyncSchema.safeParse({
        metrics: [
          {
            timestamp: '2025-06-15T08:00:00Z',
            steps: 100,
            heartRate: 72,
            calories: 50,
            distanceM: 200,
            activeMinutes: 5,
            floorsClimbed: 1,
          },
        ],
      });
      expect(result.success).toBe(true);
    });

    it('should accept metrics with optional deviceId', () => {
      const result = healthSyncSchema.safeParse({
        deviceId: '550e8400-e29b-41d4-a716-446655440000',
        metrics: [{ timestamp: '2025-06-15T08:00:00Z', steps: 0 }],
      });
      expect(result.success).toBe(true);
    });

    it('should reject empty metrics array', () => {
      const result = healthSyncSchema.safeParse({ metrics: [] });
      expect(result.success).toBe(false);
    });

    it('should reject more than 500 metrics', () => {
      const metrics = Array.from({ length: 501 }, (_, i) => ({
        timestamp: new Date(Date.now() + i * 60000).toISOString(),
        steps: 0,
      }));
      const result = healthSyncSchema.safeParse({ metrics });
      expect(result.success).toBe(false);
    });

    it('should reject heart rate above 300', () => {
      const result = healthSyncSchema.safeParse({
        metrics: [{ timestamp: '2025-06-15T08:00:00Z', heartRate: 350 }],
      });
      expect(result.success).toBe(false);
    });

    it('should reject negative steps', () => {
      const result = healthSyncSchema.safeParse({
        metrics: [{ timestamp: '2025-06-15T08:00:00Z', steps: -10 }],
      });
      expect(result.success).toBe(false);
    });
  });

  describe('planGenerateSchema', () => {
    it('should accept valid plan generation request', () => {
      const result = planGenerateSchema.safeParse({
        goal: 'Lose weight',
        durationDays: 14,
      });
      expect(result.success).toBe(true);
    });

    it('should reject invalid duration (not 7, 14, or 28)', () => {
      const result = planGenerateSchema.safeParse({
        goal: 'Lose weight',
        durationDays: 10,
      });
      expect(result.success).toBe(false);
    });

    it('should reject empty goal', () => {
      const result = planGenerateSchema.safeParse({
        goal: '',
        durationDays: 7,
      });
      expect(result.success).toBe(false);
    });

    it('should accept with excluded workout types', () => {
      const result = planGenerateSchema.safeParse({
        goal: 'Build muscle',
        durationDays: 28,
        excludedWorkoutTypes: ['Running', 'Swimming'],
      });
      expect(result.success).toBe(true);
    });
  });
});
