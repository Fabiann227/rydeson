import 'server-only';
import { getSqlite, openDatabase } from '@/db/client';
import { applyMigrations } from '@/db/migrate';
import { lastResetBoundary } from '@/domain/time';
import { getClock } from '@/lib/clock';
import { getConfig } from '@/lib/config';
import { processSingleton } from '@/lib/globals';
import { logger } from '@/lib/logger';
import { runReset } from './reset';
import { startResetSchedule } from './scheduler';

const bootedSingleton = processSingleton<Promise<void>>('boot');

/**
 * `demo_state`'s single row is boot's to create: every `*_no_delete` trigger reads it, so the
 * first reset cannot delete anything until it exists. The migration deliberately does not
 * insert it, and no code may ever delete it (`demo_state_no_delete`).
 */
export function upsertDemoState(boundary: Date): void {
  getSqlite()
    .prepare(
      `INSERT INTO demo_state (id, last_reset_at, reset_in_progress, updated_at)
       VALUES (1, ?, 0, ?)
       ON CONFLICT (id) DO UPDATE SET reset_in_progress = 0, updated_at = excluded.updated_at`,
    )
    .run(boundary.getTime(), boundary.getTime());
}

async function bootOnce(): Promise<void> {
  const startedAt = performance.now();
  // Validates the environment first: a missing variable stops the server here, by name.
  const config = getConfig();
  const now = getClock().now();
  const boundary = lastResetBoundary(now);

  // The database is disposable: every start begins from migrations and seed (ADR 0006).
  const { orm } = openDatabase(config.databasePath, { deleteExisting: true });
  applyMigrations(orm);
  upsertDemoState(boundary);

  const reset = await runReset(boundary, 'boot');
  if (reset.outcome !== 'succeeded') {
    throw new Error('The initial data load failed; see the reset_failed log line.');
  }
  if (config.resetScheduleEnabled) {
    startResetSchedule();
  }
  logger.info('boot_completed', {
    durationMs: Math.round(performance.now() - startedAt),
    resetScheduleEnabled: config.resetScheduleEnabled,
    rowsWritten: reset.rowsWritten,
    resetDurationMs: reset.durationMs,
    resetGenerateMs: reset.generateMs,
    resetTransactionMs: reset.transactionMs,
    resetGenerationHeapMb: reset.generationHeapMb,
    residentMb: reset.residentMb,
  });
}

/** Runs once per process, before the server accepts requests (`instrumentation.ts`). */
export function boot(): Promise<void> {
  let booted = bootedSingleton.get();
  if (!booted) {
    booted = bootOnce();
    bootedSingleton.set(booted);
  }
  return booted;
}
