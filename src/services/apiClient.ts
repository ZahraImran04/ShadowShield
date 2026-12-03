const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

export const RATE_LIMIT_FRIENDLY_MESSAGE =
  'Too many checks right now. Please pause for a few seconds and try again.';

export class ApiRequestError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function postApiJson<TResponse>(
  path: string,
  body: unknown,
  fallbackError: string,
  signal?: AbortSignal
): Promise<TResponse> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal,
  });

  const payload = (await response.json().catch(() => ({}))) as TResponse & {
    error?: string;
    retryAfterSeconds?: number;
  };

  if (response.status === 429) {
    const retrySec =
      typeof payload.retryAfterSeconds === 'number'
        ? payload.retryAfterSeconds
        : Number(response.headers.get('Retry-After')) || undefined;
    throw new ApiRequestError(
      payload.error || RATE_LIMIT_FRIENDLY_MESSAGE,
      429,
      retrySec
    );
  }

  if (!response.ok) {
    throw new ApiRequestError(payload.error || fallbackError, response.status);
  }

  return payload;
}
