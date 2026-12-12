import 'server-only';
import path from 'node:path';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { Orm } from './client';

/**
 * The generated SQL lives in `apps/pos/drizzle`. The working directory is the app
 * directory in development, in tests and in the standalone server (which changes into
 * its own directory, where the build copies the folder).
 */
export function migrationsFolder(): string {
  return path.join(process.cwd(), 'drizzle');
}

export function applyMigrations(orm: Orm): void {
  migrate(orm, { migrationsFolder: migrationsFolder() });
}
