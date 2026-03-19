'use client';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (response.status === 401) {
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    throw new ApiError('Unauthorized', 401);
  }

  const data: unknown = await response.json();

  if (!response.ok) {
    const errorData = data as { error?: string; details?: unknown };
    throw new ApiError(
      errorData.error ?? 'Request failed',
      response.status,
      errorData.details,
    );
  }

  return data as T;
}
