import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { hash, compare } from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET ?? 'dev-secret-change-me');
const JWT_REFRESH_SECRET = new TextEncoder().encode(process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret');
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

const SALT_ROUNDS = 12;

export interface TokenPayload extends JWTPayload {
  userId: string;
  email: string;
}

// ──────────────────────────────────────────────
// Password Hashing
// ──────────────────────────────────────────────
export async function hashPassword(password: string): Promise<string> {
  return hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return compare(password, hashedPassword);
}

// ──────────────────────────────────────────────
// JWT Token Management
// ──────────────────────────────────────────────
export async function signAccessToken(payload: { userId: string; email: string }): Promise<string> {
  return new SignJWT({ userId: payload.userId, email: payload.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .sign(JWT_SECRET);
}

export async function signRefreshToken(payload: { userId: string; email: string }): Promise<string> {
  return new SignJWT({ userId: payload.userId, email: payload.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(REFRESH_TOKEN_EXPIRY)
    .sign(JWT_REFRESH_SECRET);
}

export async function verifyAccessToken(token: string): Promise<TokenPayload> {
  const { payload } = await jwtVerify(token, JWT_SECRET);
  return payload as TokenPayload;
}

export async function verifyRefreshToken(token: string): Promise<TokenPayload> {
  const { payload } = await jwtVerify(token, JWT_REFRESH_SECRET);
  return payload as TokenPayload;
}

// ──────────────────────────────────────────────
// Cookie Helpers
// ──────────────────────────────────────────────
export async function setAuthCookies(
  userId: string,
  email: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = await signAccessToken({ userId, email });
  const refreshToken = await signRefreshToken({ userId, email });

  const cookieStore = await cookies();

  cookieStore.set('access_token', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 15 * 60, // 15 minutes
    path: '/',
  });

  cookieStore.set('refresh_token', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60, // 7 days
    path: '/',
  });

  return { accessToken, refreshToken };
}

export async function clearAuthCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete('access_token');
  cookieStore.delete('refresh_token');
}

// ──────────────────────────────────────────────
// Auth Middleware for API Routes
// ──────────────────────────────────────────────
export interface AuthenticatedRequest extends NextRequest {
  userId: string;
  userEmail: string;
}

export type AuthenticatedHandler = (
  req: AuthenticatedRequest,
  context?: Record<string, unknown>,
) => Promise<NextResponse>;

export function withAuth(handler: AuthenticatedHandler): (req: NextRequest) => Promise<NextResponse> {
  return async (req: NextRequest): Promise<NextResponse> => {
    // Check Authorization: Bearer header first (for mobile clients)
    const authHeader = req.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const token = authHeader.slice(7);
        const payload = await verifyAccessToken(token);
        const authReq = req as AuthenticatedRequest;
        authReq.userId = payload.userId;
        authReq.userEmail = payload.email;
        return handler(authReq);
      } catch {
        return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
      }
    }

    // Fall back to cookie-based auth (for web clients)
    const accessToken = req.cookies.get('access_token')?.value;

    if (!accessToken) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    try {
      const payload = await verifyAccessToken(accessToken);

      // Attach user info to the request
      const authReq = req as AuthenticatedRequest;
      authReq.userId = payload.userId;
      authReq.userEmail = payload.email;

      return handler(authReq);
    } catch {
      // Try refresh token
      const refreshToken = req.cookies.get('refresh_token')?.value;
      if (!refreshToken) {
        return NextResponse.json({ error: 'Token expired' }, { status: 401 });
      }

      try {
        const refreshPayload = await verifyRefreshToken(refreshToken);
        const newAccessToken = await signAccessToken({
          userId: refreshPayload.userId,
          email: refreshPayload.email,
        });

        const authReq = req as AuthenticatedRequest;
        authReq.userId = refreshPayload.userId;
        authReq.userEmail = refreshPayload.email;

        const response = await handler(authReq);

        // Set new access token cookie on the response
        response.cookies.set('access_token', newAccessToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          maxAge: 15 * 60,
          path: '/',
        });

        return response;
      } catch {
        return NextResponse.json({ error: 'Session expired, please login again' }, { status: 401 });
      }
    }
  };
}
