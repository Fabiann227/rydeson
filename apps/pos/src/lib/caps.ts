import 'server-only';
import { eq, sql } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { visitorCounters } from '@/db/schema';
import { capErrorCode, DomainError, type CounterArea } from '@/domain/errors';
import { nextResetAt, secondsUntil } from '@/domain/time';

/**
 * The per-area caps between two resets (FR-34, architecture 10.3). One `visitor_counters` row
 * per area, incremented inside the creating transaction, with
 * `CHECK (used_count BETWEEN 0 AND cap_count)` as the backstop.
 *
 * The rows and their caps are created by `drizzle/0001_r2_triggers.sql`: this module never
 * inserts or deletes one, and a trigger refuses both.
 *
 * Five areas cap a **total** rather than a visitor's share — branches, staff accounts,
 * products, categories and supply items are seeded and the cap counts the seeded rows too.
 * For those the caller passes the table's current row count, because the reset puts
 * `used_count` back to 0 and the counter alone could not express "4 of 8 already exist".
 */
export function readCap(executor: Executor, area: CounterArea): { used: number; cap: number } {
  const row = executor
    .select({ used: visitorCounters.usedCount, cap: visitorCounters.capCount })
    .from(visitorCounters)
    .where(eq(visitorCounters.area, area))
    .get();
  if (!row) {
    throw new Error(`visitor_counters has no row for ${area}; the migrations create all fourteen`);
  }
  return row;
}

function capReached(area: CounterArea, now: Date): DomainError {
  const resetAt = nextResetAt(now);
  return new DomainError(capErrorCode(area), {
    details: { kind: 'cap', resetAt, retryAfterSeconds: secondsUntil(resetAt, now) },
  });
}

/**
 * Refuses with `429 <area>_cap_reached` when the area is full. `existingRows` is given for the
 * five total-count areas and compared with the same cap.
 */
export function assertBelowCap(
  tx: Executor,
  area: CounterArea,
  now: Date,
  existingRows?: number,
): void {
  const { used, cap } = readCap(tx, area);
  if (used >= cap || (existingRows !== undefined && existingRows >= cap)) {
    throw capReached(area, now);
  }
}

/** Counts one created row. The column's CHECK is the backstop behind `assertBelowCap`. */
export function incrementCap(tx: Executor, area: CounterArea, now: Date): void {
  tx.update(visitorCounters)
    .set({ usedCount: sql`${visitorCounters.usedCount} + 1`, updatedAt: now })
    .where(eq(visitorCounters.area, area))
    .run();
}

/** Check and count in one call, for the common case of a single created row. */
export function consumeCap(
  tx: Executor,
  area: CounterArea,
  now: Date,
  existingRows?: number,
): void {
  assertBelowCap(tx, area, now, existingRows);
  incrementCap(tx, area, now);
}
