import { afterAll, beforeAll, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { HISTORY_DAYS } from '@/domain/time';
import { setupTestDatabase, type TestDatabase } from '@/test/helpers';
import { runReset } from './reset';
import { generateSeed } from './seed/generate';

/**
 * NFR-3: the hourly reset must not hold the server's only thread for longer than 60 seconds,
 * and must not spend more memory than the 384 MB heap allows. This runs the **full** 60-day
 * seed once, on a database that already holds a cycle, which is the steady state on the
 * server: about 47.000 rows deleted and written again.
 *
 * Measured figures are in `apps/pos/README.md`; the fallback if a host is slower is
 * `SEED_HISTORY_DAYS` (architecture 11.2).
 */
const BUDGET_MS = 60_000;

let database: TestDatabase;

beforeAll(async () => {
  database = await setupTestDatabase({ historyDays: 1 });
});

afterAll(() => {
  database.cleanup();
});

it('resets the full seed well inside the 60-second budget', async () => {
  const result = await runReset(database.clock.now(), 'schedule', (boundary) =>
    generateSeed(boundary),
  );

  const sales = (getSqlite().prepare('SELECT COUNT(*) AS n FROM sales').get() as { n: number }).n;
  // Printed, as `e2e/measurements.spec.ts` prints its three figures: a budget nobody reads is
  // a budget nobody notices drifting. Slices 1 to 5 each had to be measured by hand for the
  // status note; from slice 6 on, every test run states them.
  console.log(
    `resetBudget: ${JSON.stringify({
      rowsWritten: result.rowsWritten,
      sales,
      durationMs: result.durationMs,
      transactionMs: result.transactionMs,
      generationHeapMb: result.generationHeapMb,
      budgetMs: BUDGET_MS,
      percentOfBudget:
        result.durationMs === null ? null : Math.round((result.durationMs / BUDGET_MS) * 1000) / 10,
    })}`,
  );
  expect(result.outcome).toBe('succeeded');
  // The whole run, and the one blocking transaction inside it, against the budget.
  expect(result.durationMs).toBeLessThan(BUDGET_MS);
  expect(result.transactionMs).toBeLessThan(BUDGET_MS);
  // The seed is the size the architecture planned for, so the figure means something.
  expect(result.rowsWritten).toBeGreaterThan(40_000);
  expect(sales).toBeGreaterThan(10_000);
  expect(HISTORY_DAYS).toBe(60);
  // Generation holds the whole dataset in memory at once; 384 MB is the heap cap.
  expect(result.generationHeapMb).toBeLessThan(200);
}, 120_000);
