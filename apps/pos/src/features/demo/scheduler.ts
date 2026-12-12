import 'server-only';
import { getDb } from '@/db/client';
import { lastResetBoundary } from '@/domain/time';
import { getClock } from '@/lib/clock';
import { readDemoState } from '@/lib/demo-state';
import { processSingleton } from '@/lib/globals';
import { describeError, logger } from '@/lib/logger';
import { isResetRunning, runReset } from './reset';

const TICK_MS = 20_000;
const timerSingleton = processSingleton<NodeJS.Timeout>('resetTimer');
/** The boundary whose scheduled run failed; it is not tried again. */
const failedBoundary = processSingleton<number>('resetFailedBoundary');

/**
 * One tick of the hourly schedule: resets when a new hour boundary has arrived since the
 * data was last reset. WIB has no daylight saving, so "every hour on the hour WIB" is the
 * top of every UTC hour.
 *
 * A boundary whose run failed is retried only when the next boundary arrives, so a
 * persistent fault cannot spin every 20 seconds.
 */
export async function tickResetSchedule(now: Date): Promise<void> {
  const boundary = lastResetBoundary(now);
  const state = readDemoState(getDb());
  const isDue = state !== null && boundary.getTime() > state.lastResetAt.getTime();
  if (!isDue || isResetRunning() || failedBoundary.get() === boundary.getTime()) {
    return;
  }
  const result = await runReset(boundary, 'schedule');
  failedBoundary.set(result.outcome === 'failed' ? boundary.getTime() : undefined);
}

/** Starts the in-process timer. One instance only (ADR 0006), so no lock is needed. */
export function startResetSchedule(): void {
  if (timerSingleton.get()) {
    return;
  }
  const timer = setInterval(() => {
    tickResetSchedule(getClock().now()).catch((error: unknown) => {
      logger.error('reset_tick_failed', describeError(error));
    });
  }, TICK_MS);
  // The timer must not keep the process alive during shutdown.
  timer.unref();
  timerSingleton.set(timer);
}

export function stopResetSchedule(): void {
  const timer = timerSingleton.get();
  if (timer) {
    clearInterval(timer);
    timerSingleton.set(undefined);
  }
  failedBoundary.set(undefined);
}
