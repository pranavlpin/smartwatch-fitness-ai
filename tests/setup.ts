import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';

// Set test environment variables
process.env.JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars';
process.env.OPENAI_API_KEY = 'test-openai-key';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.NODE_ENV = 'test';

// Restore all mocks after each test
afterEach(() => {
  vi.restoreAllMocks();
});
