// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
const apiUrl = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');
const unauthorizedListeners = new Set<(token: string) => void>();

export function onUnauthorized(listener: (token: string) => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string | null,
    public readonly details: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest(path: string, init: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`${apiUrl}/${path.replace(/^\/+/, '')}`, {
    ...init,
    headers,
  });
  if (response.status === 401) {
    const authorization = headers.get('Authorization');
    if (authorization?.startsWith('Bearer ')) {
      unauthorizedListeners.forEach((listener) => listener(authorization.slice(7)));
    }
  }
  if (response.status === 204) return null;

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      `server returned ${response.status} with invalid JSON`,
      response.status,
      null,
      null,
    );
  }
  if (!response.ok) {
    if (
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof data.error === 'object' &&
      data.error !== null &&
      'message' in data.error &&
      typeof data.error.message === 'string'
    ) {
      const code =
        'code' in data.error && typeof data.error.code === 'string' ? data.error.code : null;
      const details = 'details' in data.error ? data.error.details : null;
      throw new ApiError(data.error.message, response.status, code, details);
    }
    throw new ApiError(`server returned ${response.status}`, response.status, null, null);
  }
  return data;
}
