import 'server-only';
import { desc, eq, notInArray } from 'drizzle-orm';
import { getDb, getSqlite, type SqliteConnection } from '@/db/client';
import { findLedgerMismatches, RESET_DELETE_ORDER } from '@/db/integrity';
import { resetRuns } from '@/db/schema';
import { getConfig } from '@/lib/config';
import { processSingleton } from '@/lib/globals';
import { describeError, logger } from '@/lib/logger';
import { applySeed, readSaleSequences, writeSaleSequences } from './seed/apply';
import { generateSeed, type SeedData } from './seed/generate';

export type ResetTrigger = 'boot' | 'schedule';
export type ResetOutcome = {
  outcome: 'succeeded' | 'failed' | 'skipped';
  durationMs: number;
  /** Time the single blocking transaction took, within `durationMs`. */
  transactionMs: number;
  /** Time spent generating the seed outside any transaction, within `durationMs`. */
  generateMs: number;
  rowsWritten: number;
  /** Heap used right after generation minus heap used before it, in whole megabytes. */
  generationHeapMb: number;
  /** Resident set size after the reset, in whole megabytes. */
  residentMb: number;
};

const RESET_RUNS_KEPT = 200;
const runInProgress = processSingleton<boolean>('resetRunning');

export function isResetRunning(): boolean {
  return runInProgress.get() === true;
}

const megabytes = (bytes: number) => Math.round(bytes / (1024 * 1024));

/**
 * The one blocking step. A single synchronous `BEGIN IMMEDIATE` transaction on the server's
 * only JavaScript thread: no request handler runs while it executes and no other connection
 * can read uncommitted rows, so a request sees the data entirely before or entirely after.
 * Anything thrown rolls back and leaves the previous data intact (NFR-4).
 *
 * `reset_in_progress = 1` is what unlocks the `*_no_delete` triggers. `demo_state`'s single
 * row is created by boot and is only ever updated here; `visitor_counters` rows are created by
 * the migration and are only ever set back to 0 here. Both are refused a delete by a trigger.
 */
function replaceData(sqlite: SqliteConnection, data: SeedData): number {
  const boundary = data.generatedFor.getTime();
  const transaction = sqlite.transaction(() => {
    const flagged = sqlite
      .prepare(`UPDATE demo_state SET reset_in_progress = 1, updated_at = ? WHERE id = 1`)
      .run(boundary);
    if (flagged.changes !== 1) {
      throw new Error('demo_state has no row: boot must upsert it before the first reset');
    }

    // Read the high-water marks before the branches they reference are rewritten (ADR 0011).
    const sequenceMarks = readSaleSequences(sqlite);
    sqlite.prepare('DELETE FROM sale_sequences').run();

    for (const table of RESET_DELETE_ORDER) {
      sqlite.prepare(`DELETE FROM ${table}`).run();
    }

    const rowsWritten = applySeed(sqlite, data) + writeSaleSequences(sqlite, data, sequenceMarks);

    sqlite.prepare(`UPDATE visitor_counters SET used_count = 0, updated_at = ?`).run(boundary);

    const mismatches = findLedgerMismatches(getDb());
    if (mismatches.length > 0) {
      const first = mismatches[0];
      throw new Error(
        `Seed ledger is inconsistent in ${mismatches.length} place(s), first: ${first.problem} at ${first.location} for ${first.itemId}`,
      );
    }

    sqlite
      .prepare(
        `UPDATE demo_state SET last_reset_at = ?, reset_in_progress = 0, updated_at = ?
          WHERE id = 1`,
      )
      .run(boundary, boundary);
    return rowsWritten;
  });
  return transaction.immediate();
}

function recordStart(trigger: ResetTrigger, boundary: Date): number {
  const startedAt = new Date();
  const row = getDb()
    .insert(resetRuns)
    .values({ trigger, boundaryAt: boundary, startedAt, outcome: 'running', createdAt: startedAt })
    .returning({ id: resetRuns.id })
    .get();
  return row.id;
}

function recordEnd(
  runId: number,
  result: { outcome: 'succeeded' | 'failed'; durationMs: number; rowsWritten: number },
  errorMessage: string | null,
): void {
  const db = getDb();
  db.update(resetRuns)
    .set({
      outcome: result.outcome,
      finishedAt: new Date(),
      durationMs: result.durationMs,
      rowsWritten: result.rowsWritten,
      errorMessage,
    })
    .where(eq(resetRuns.id, runId))
    .run();
  const kept = db
    .select({ id: resetRuns.id })
    .from(resetRuns)
    .orderBy(desc(resetRuns.id))
    .limit(RESET_RUNS_KEPT);
  db.delete(resetRuns).where(notInArray(resetRuns.id, kept)).run();
}

/**
 * Restores every visitor-changeable table to the seed for `boundary` (FR-33). The run history
 * and the `sale_sequences` high-water marks are untouched. Idempotent per boundary. A failure
 * is recorded and logged, never thrown: the previous data stays in place (NFR-4).
 *
 * The duration and the memory the generation costs are logged on every run, which is how
 * NFR-3's budget is measured rather than assumed (architecture 11.2).
 *
 * `generate` exists so a test can make the seed fail or shorten the history.
 */
export async function runReset(
  boundary: Date,
  trigger: ResetTrigger,
  generate: (now: Date) => Promise<SeedData> = (now) =>
    generateSeed(now, { historyDays: getConfig().seedHistoryDays }),
): Promise<ResetOutcome> {
  if (isResetRunning()) {
    return {
      outcome: 'skipped',
      durationMs: 0,
      transactionMs: 0,
      generateMs: 0,
      rowsWritten: 0,
      generationHeapMb: 0,
      residentMb: megabytes(process.memoryUsage().rss),
    };
  }
  runInProgress.set(true);
  const startedAt = performance.now();
  const heapBefore = process.memoryUsage().heapUsed;
  const runId = recordStart(trigger, boundary);
  try {
    // Outside any transaction: requests keep being served while the seed is generated.
    const data = await generate(boundary);
    const generateMs = Math.round(performance.now() - startedAt);
    const generationHeapMb = Math.max(0, megabytes(process.memoryUsage().heapUsed - heapBefore));

    const transactionStartedAt = performance.now();
    const rowsWritten = replaceData(getSqlite(), data);
    const transactionMs = Math.round(performance.now() - transactionStartedAt);
    getSqlite().pragma('wal_checkpoint(TRUNCATE)');

    const durationMs = Math.round(performance.now() - startedAt);
    const residentMb = megabytes(process.memoryUsage().rss);
    recordEnd(runId, { outcome: 'succeeded', durationMs, rowsWritten }, null);
    logger.info('reset_succeeded', {
      trigger,
      boundary: boundary.toISOString(),
      durationMs,
      generateMs,
      transactionMs,
      rowsWritten,
      generationHeapMb,
      residentMb,
    });
    return {
      outcome: 'succeeded',
      durationMs,
      transactionMs,
      generateMs,
      rowsWritten,
      generationHeapMb,
      residentMb,
    };
  } catch (error) {
    const durationMs = Math.round(performance.now() - startedAt);
    const description = describeError(error);
    recordEnd(runId, { outcome: 'failed', durationMs, rowsWritten: 0 }, description.errorMessage);
    logger.error('reset_failed', {
      trigger,
      boundary: boundary.toISOString(),
      durationMs,
      ...description,
    });
    return {
      outcome: 'failed',
      durationMs,
      transactionMs: 0,
      generateMs: 0,
      rowsWritten: 0,
      generationHeapMb: 0,
      residentMb: megabytes(process.memoryUsage().rss),
    };
  } finally {
    runInProgress.set(false);
  }
}

export type LastReset = {
  /** The hour boundary of the newest run, ISO 8601 UTC. */
  at: string;
  outcome: 'running' | 'succeeded' | 'failed';
};

/** The newest reset run, for the health endpoint. */
export function readLastReset(): LastReset | null {
  const row = getDb()
    .select({ boundaryAt: resetRuns.boundaryAt, outcome: resetRuns.outcome })
    .from(resetRuns)
    .orderBy(desc(resetRuns.id))
    .limit(1)
    .get();
  return row ? { at: row.boundaryAt.toISOString(), outcome: row.outcome } : null;
}
