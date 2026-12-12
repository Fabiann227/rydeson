import 'server-only';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import { processSingleton } from '@/lib/globals';
import * as schema from './schema';

export type Orm = BetterSQLite3Database<typeof schema>;
/** The database or an open transaction: what repository functions accept. */
export type Executor = BaseSQLiteDatabase<'sync', Database.RunResult, typeof schema>;
export type SqliteConnection = Database.Database;

type Connection = { sqlite: SqliteConnection; orm: Orm; path: string };

const connectionSingleton = processSingleton<Connection>('database');

function applyPragmas(sqlite: SqliteConnection): void {
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('synchronous = NORMAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');
  sqlite.pragma('cache_size = -16000');
  sqlite.pragma('temp_store = MEMORY');
}

function removeDatabaseFiles(databasePath: string): void {
  for (const suffix of ['', '-wal', '-shm']) {
    rmSync(`${databasePath}${suffix}`, { force: true });
  }
}

/**
 * Opens the process-wide connection. With `deleteExisting` the file is removed first:
 * the database is disposable and every boot starts from migrations and seed (ADR 0006).
 */
export function openDatabase(
  databasePath: string,
  options: { deleteExisting: boolean },
): Connection {
  closeDatabase();
  const absolutePath = path.resolve(databasePath);
  mkdirSync(path.dirname(absolutePath), { recursive: true });
  if (options.deleteExisting) {
    removeDatabaseFiles(absolutePath);
  }
  const sqlite = new Database(absolutePath);
  applyPragmas(sqlite);
  const connection: Connection = { sqlite, orm: drizzle(sqlite, { schema }), path: absolutePath };
  connectionSingleton.set(connection);
  return connection;
}

export function closeDatabase(): void {
  const connection = connectionSingleton.get();
  if (connection) {
    connection.sqlite.close();
    connectionSingleton.set(undefined);
  }
}

export function isDatabaseOpen(): boolean {
  return connectionSingleton.get() !== undefined;
}

function requireConnection(): Connection {
  const connection = connectionSingleton.get();
  if (!connection) {
    throw new Error('The database is not open. The boot sequence must run first.');
  }
  return connection;
}

export function getDb(): Orm {
  return requireConnection().orm;
}

export function getSqlite(): SqliteConnection {
  return requireConnection().sqlite;
}

/**
 * Every write use case is exactly one of these: `BEGIN IMMEDIATE` takes SQLite's write
 * lock before the first read, so writers are serialised and each sees committed data.
 * The callback must be synchronous — better-sqlite3 commits at the first `await`.
 */
export function writeTransaction<T>(work: (tx: Executor) => T): T {
  return getDb().transaction((tx) => work(tx), { behavior: 'immediate' });
}

/** One consistent snapshot for a page render or GET handler (architecture section 11). */
export function readTransaction<T>(work: (tx: Executor) => T): T {
  return getDb().transaction((tx) => work(tx), { behavior: 'deferred' });
}
