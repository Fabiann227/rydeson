import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb, isDatabaseOpen, type Executor } from '@/db/client';
import { demoState } from '@/db/schema';

/**
 * The one `demo_state` row: where the demo cycle stands. The two visitor counts that lived
 * here in revision 1 are now `visitor_counters`, one row per capped area (`lib/caps.ts`).
 */
export type DemoState = {
  lastResetAt: Date;
  resetInProgress: boolean;
};

export function readDemoState(executor: Executor): DemoState | null {
  const row = executor
    .select({
      lastResetAt: demoState.lastResetAt,
      resetInProgress: demoState.resetInProgress,
    })
    .from(demoState)
    .where(eq(demoState.id, 1))
    .get();
  return row ?? null;
}

/**
 * The instant of the last reset, for the `X-Demo-Reset-At` header and the reset notice.
 * `null` when the database is unavailable; a header is then simply omitted.
 */
export function readLastResetAt(): Date | null {
  if (!isDatabaseOpen()) {
    return null;
  }
  try {
    return readDemoState(getDb())?.lastResetAt ?? null;
  } catch {
    // Reported by the health endpoint; a missing header must not fail the request.
    return null;
  }
}
