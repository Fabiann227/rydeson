import 'server-only';
import { asc, count, eq, sql } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { branches, users } from '@/db/schema';
import type { StaffAccount } from './schema';

const accountColumns = {
  id: users.id,
  displayName: users.displayName,
  signInName: users.signInName,
  role: users.role,
  branchId: users.branchId,
  branchName: branches.name,
  isActive: users.isActive,
  isProtected: users.isProtected,
};

/** The explicit output shape. `password_hash` is not selected anywhere in this module. */
export function listAccounts(executor: Executor): StaffAccount[] {
  return executor
    .select(accountColumns)
    .from(users)
    .leftJoin(branches, eq(branches.id, users.branchId))
    .orderBy(asc(users.role), sql`${users.displayName} COLLATE NOCASE`, asc(users.id))
    .all()
    .map((row) => ({ ...row, branchName: row.branchName ?? null }));
}

export function findAccount(executor: Executor, userId: string): StaffAccount | null {
  const row = executor
    .select(accountColumns)
    .from(users)
    .leftJoin(branches, eq(branches.id, users.branchId))
    .where(eq(users.id, userId))
    .get();
  return row ? { ...row, branchName: row.branchName ?? null } : null;
}

export function findAccountIdBySignInName(executor: Executor, signInName: string): string | null {
  return (
    executor
      .select({ id: users.id })
      .from(users)
      .where(sql`${users.signInName} = ${signInName} COLLATE NOCASE`)
      .get()?.id ?? null
  );
}

export function countAccounts(executor: Executor): number {
  return executor.select({ total: count() }).from(users).get()?.total ?? 0;
}

export type NewStaffAccount = {
  id: string;
  displayName: string;
  signInName: string;
  branchId: string;
  passwordHash: string;
};

/** Always `role = 'staff'`: no request can create an owner (architecture 10.1). */
export function insertStaffAccount(tx: Executor, account: NewStaffAccount, now: Date): void {
  tx.insert(users)
    .values({
      id: account.id,
      signInName: account.signInName,
      displayName: account.displayName,
      role: 'staff',
      branchId: account.branchId,
      isActive: true,
      isProtected: false,
      passwordHash: account.passwordHash,
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

export type AccountChanges = {
  displayName?: string;
  branchId?: string;
  isActive?: boolean;
};

export function updateAccountRow(
  tx: Executor,
  userId: string,
  changes: AccountChanges,
  now: Date,
): void {
  tx.update(users)
    .set({ ...changes, updatedAt: now })
    .where(eq(users.id, userId))
    .run();
}
