import { apiRequest, type ApiResult } from '@/lib/api-client';
import { SESSION_ENDED_QUERY, SIGN_IN_PATH } from '@/lib/route-policy';
import { noteResetAt } from './reset-store';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * `apiRequest` for signed-in screens. It adds the two reactions every screen shares:
 * the reset notice (the server reports the last reset with every response) and the move to
 * the sign-in page when the session has ended. What the visitor was building in the
 * checkout stays on the device and is restored after signing in again (flow 7d).
 */
export async function callApi<T = undefined>(
  method: Method,
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  const result = await apiRequest<T>(method, path, body);
  noteResetAt(result.resetAt);
  if (!result.ok && result.status === 401) {
    // A full navigation on purpose: nothing rendered for the ended session stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${SIGN_IN_PATH}?${SESSION_ENDED_QUERY}`);
  }
  return result;
}
