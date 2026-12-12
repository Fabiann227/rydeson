import 'server-only';
import { nextResetAt } from '@/domain/time';
import { readLastReset, type LastReset } from './reset';

export type Health = {
  status: 'ok';
  lastReset: LastReset | null;
  /** ISO 8601 UTC. */
  nextResetAt: string;
};

/** Reads the database, so it fails — and the endpoint answers 503 — when that is broken. */
export function getHealth(now: Date): Health {
  return {
    status: 'ok',
    lastReset: readLastReset(),
    nextResetAt: nextResetAt(now).toISOString(),
  };
}
