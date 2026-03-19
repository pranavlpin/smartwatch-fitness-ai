import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockPrismaClient, type MockPrismaClient } from '../helpers/prisma-mock';
import { createMockUser, createRegisterInput, createLoginInput } from '../factories/user-factory';
import { hashPassword } from '@/lib/auth';

// ── Mocks ───────────────────────────────────────
let mockPrisma: MockPrismaClient;

vi.mock('@/lib/db', () => {
  const client = createMockPrismaClient();
  mockPrisma = client;
  return { prisma: client };
});

// Mock next/headers cookies for setAuthCookies
const mockCookieStore = {
  set: vi.fn(),
  delete: vi.fn(),
  get: vi.fn(),
};

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => mockCookieStore),
}));

// ── Tests ───────────────────────────────────────
describe('Auth Flow — Register', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should register a new user and return 201 with tokens', async () => {
    const { POST } = await import('@/app/api/auth/register/route');

    const input = createRegisterInput();
    const mockUser = createMockUser({
      email: input.email as string,
      name: input.name as string,
    });

    mockPrisma.user.findUnique.mockResolvedValue(null); // no existing user
    mockPrisma.user.create.mockResolvedValue({
      id: mockUser.id,
      email: mockUser.email,
      name: mockUser.name,
      createdAt: mockUser.createdAt,
    });

    const req = new Request('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    const response = await POST(req as unknown as import('next/server').NextRequest);

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.user).toBeDefined();
    expect(body.user.email).toBe(input.email);
    expect(body.accessToken).toBeDefined();
    expect(body.refreshToken).toBeDefined();
    // Password hash should NOT be in the create call with plain password
    expect(mockPrisma.user.create).toHaveBeenCalledOnce();
    const createArg = mockPrisma.user.create.mock.calls[0][0];
    expect(createArg.data.passwordHash).toBeDefined();
    expect(createArg.data.passwordHash).not.toBe(input.password);
  });

  it('should return 409 when email already exists', async () => {
    const { POST } = await import('@/app/api/auth/register/route');

    const existingUser = createMockUser();
    mockPrisma.user.findUnique.mockResolvedValue(existingUser);

    const req = new Request('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createRegisterInput({ email: existingUser.email })),
    });

    const response = await POST(req as unknown as import('next/server').NextRequest);

    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error).toBe('Email already registered');
    expect(mockPrisma.user.create).not.toHaveBeenCalled();
  });

  it('should return 400 for invalid input', async () => {
    const { POST } = await import('@/app/api/auth/register/route');

    const req = new Request('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bad', password: '123' }),
    });

    const response = await POST(req as unknown as import('next/server').NextRequest);

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('Validation failed');
    expect(body.details).toBeDefined();
  });

  it('should hash the password before storing', async () => {
    const { POST } = await import('@/app/api/auth/register/route');

    const input = createRegisterInput();
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 'new-user',
      email: input.email,
      name: input.name,
      createdAt: new Date(),
    });

    const req = new Request('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    await POST(req as unknown as import('next/server').NextRequest);

    const createArg = mockPrisma.user.create.mock.calls[0][0];
    // Should be a bcrypt hash, not the plain password
    expect(createArg.data.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('should set auth cookies on successful registration', async () => {
    const { POST } = await import('@/app/api/auth/register/route');

    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 'new-user',
      email: 'new@test.com',
      name: 'New',
      createdAt: new Date(),
    });

    const req = new Request('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createRegisterInput({ email: 'new@test.com' })),
    });

    await POST(req as unknown as import('next/server').NextRequest);

    expect(mockCookieStore.set).toHaveBeenCalledTimes(2);
    // First call sets access_token, second sets refresh_token
    expect(mockCookieStore.set.mock.calls[0][0]).toBe('access_token');
    expect(mockCookieStore.set.mock.calls[1][0]).toBe('refresh_token');
  });
});

describe('Auth Flow — Login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should login with valid credentials and return user + tokens', async () => {
    const { POST } = await import('@/app/api/auth/login/route');

    const password = 'SecurePass123!';
    const passwordHash = await hashPassword(password);
    const mockUser = createMockUser({ passwordHash });

    mockPrisma.user.findUnique.mockResolvedValue(mockUser);

    const req = new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: mockUser.email, password }),
    });

    const response = await POST(req as unknown as import('next/server').NextRequest);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.user).toBeDefined();
    expect(body.user.email).toBe(mockUser.email);
    // Should NOT include passwordHash in response
    expect(body.user.passwordHash).toBeUndefined();
    expect(body.accessToken).toBeDefined();
    expect(body.refreshToken).toBeDefined();
  });

  it('should return 401 for non-existent email', async () => {
    const { POST } = await import('@/app/api/auth/login/route');

    mockPrisma.user.findUnique.mockResolvedValue(null);

    const req = new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createLoginInput({ email: 'noone@test.com' })),
    });

    const response = await POST(req as unknown as import('next/server').NextRequest);

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error).toBe('Invalid email or password');
  });

  it('should return 401 for wrong password', async () => {
    const { POST } = await import('@/app/api/auth/login/route');

    const passwordHash = await hashPassword('CorrectPassword');
    const mockUser = createMockUser({ passwordHash });
    mockPrisma.user.findUnique.mockResolvedValue(mockUser);

    const req = new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: mockUser.email, password: 'WrongPassword' }),
    });

    const response = await POST(req as unknown as import('next/server').NextRequest);

    expect(response.status).toBe(401);
  });

  it('should return 400 for invalid input', async () => {
    const { POST } = await import('@/app/api/auth/login/route');

    const req = new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bad-email', password: '' }),
    });

    const response = await POST(req as unknown as import('next/server').NextRequest);

    expect(response.status).toBe(400);
  });
});
