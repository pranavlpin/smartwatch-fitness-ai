import { NextRequest } from 'next/server';
import { signAccessToken, signRefreshToken } from '@/lib/auth';

/**
 * Create a mock NextRequest with optional body and headers.
 */
export function createMockRequest(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
  } = {},
): NextRequest {
  const { method = 'GET', body, headers = {}, cookies = {} } = options;

  const requestInit: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  };

  if (body && method !== 'GET') {
    requestInit.body = JSON.stringify(body);
  }

  const req = new NextRequest(new URL(url, 'http://localhost:3000'), requestInit);

  // Set cookies on the request
  for (const [name, value] of Object.entries(cookies)) {
    req.cookies.set(name, value);
  }

  return req;
}

/**
 * Create an authenticated mock request with valid JWT access token.
 */
export async function createAuthenticatedRequest(
  url: string,
  userId: string,
  email: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<NextRequest> {
  const accessToken = await signAccessToken({ userId, email });

  return createMockRequest(url, {
    ...options,
    cookies: {
      access_token: accessToken,
    },
  });
}

/**
 * Create an authenticated request with only a refresh token (expired access).
 */
export async function createRefreshOnlyRequest(
  url: string,
  userId: string,
  email: string,
  options: {
    method?: string;
    body?: unknown;
  } = {},
): Promise<NextRequest> {
  const refreshToken = await signRefreshToken({ userId, email });

  return createMockRequest(url, {
    ...options,
    cookies: {
      refresh_token: refreshToken,
    },
  });
}

/**
 * Parse a NextResponse JSON body.
 */
export async function parseResponse<T = unknown>(
  response: Response,
): Promise<{ status: number; body: T }> {
  const body = (await response.json()) as T;
  return { status: response.status, body };
}
