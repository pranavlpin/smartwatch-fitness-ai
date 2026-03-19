let userCounter = 0;

export interface MockUser {
  id: string;
  email: string;
  passwordHash: string;
  name: string | null;
  age: number | null;
  weightKg: number | null;
  heightCm: number | null;
  gender: string | null;
  fitnessGoal: string | null;
  activityLevel: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create a mock user with sensible defaults.
 */
export function createMockUser(overrides: Partial<MockUser> = {}): MockUser {
  userCounter++;
  return {
    id: `user-${userCounter}-${Date.now()}`,
    email: `user${userCounter}@test.com`,
    passwordHash: '$2a$12$fakehashvalue.that.looks.realistic.enough.for.testing',
    name: `Test User ${userCounter}`,
    age: 30,
    weightKg: 75,
    heightCm: 175,
    gender: 'male',
    fitnessGoal: 'Build muscle and improve endurance',
    activityLevel: 'INTERMEDIATE',
    timezone: 'UTC',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
    ...overrides,
  };
}

/**
 * Create a user without the password hash (for API response assertions).
 */
export function createMockUserResponse(overrides: Partial<MockUser> = {}): Omit<MockUser, 'passwordHash'> {
  const { passwordHash: _, ...user } = createMockUser(overrides);
  return user;
}

/**
 * Create minimal registration input.
 */
export function createRegisterInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  userCounter++;
  return {
    email: `newuser${userCounter}@test.com`,
    password: 'SecurePass123!',
    name: `New User ${userCounter}`,
    age: 25,
    weightKg: 70,
    heightCm: 170,
    activityLevel: 'BEGINNER',
    ...overrides,
  };
}

/**
 * Create login credentials.
 */
export function createLoginInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    email: 'user@test.com',
    password: 'SecurePass123!',
    ...overrides,
  };
}
