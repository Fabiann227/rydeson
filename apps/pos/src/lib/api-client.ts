/**
 * The browser's way to call `/api/v1`. Safe to import from client components.
 *
 * It sends what the server's CSRF checks need: a same-origin request (the browser adds
 * `Origin` itself) with `Content-Type: application/json`, and the session cookie.
 */
export type ApiError = {
  /** A stable code from `domain/errors.ts`, or `network_error` when no response arrived. */
  code: string;
  /** Ready to display, in the visitor's language. Empty for `network_error`. */
  message: string;
  /** Present with `validation_failed`: dotted request path → reason code. */
  fields?: Record<string, string>;
};

export type ApiResult<T> =
  | { ok: true; status: number; data: T; resetAt: string | null }
  | {
      ok: false;
      /** 0 when the request never reached the server. */
      status: number;
      error: ApiError;
      /** From `Retry-After` on 429 responses. */
      retryAfterSeconds: number | null;
      resetAt: string | null;
    };

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

function isErrorBody(body: unknown): body is { error: ApiError } {
  return (
    typeof body === 'object' &&
    body !== null &&
    'error' in body &&
    typeof (body as { error: { code?: unknown } }).error?.code === 'string'
  );
}

export async function apiRequest<T = undefined>(
  method: Method,
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      error: { code: 'network_error', message: '' },
      retryAfterSeconds: null,
      resetAt: null,
    };
  }

  const resetAt = response.headers.get('X-Demo-Reset-At');
  const payload: unknown =
    response.status === 204 ? undefined : await response.json().catch(() => undefined);

  if (response.ok) {
    return { ok: true, status: response.status, data: payload as T, resetAt };
  }
  const retryAfter = Number(response.headers.get('Retry-After'));
  return {
    ok: false,
    status: response.status,
    error: isErrorBody(payload) ? payload.error : { code: 'internal_error', message: '' },
    retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    resetAt,
  };
}
