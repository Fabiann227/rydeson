import 'server-only';
import { asc, eq, sql } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { branches, users } from '@/db/schema';
import type { Role } from '@/domain/permissions';

/** What sign-in needs: the account, its branch, and both active flags. */
export type SignInRecord = {
  id: string;
  signInName: string;
  displayName: string;
  role: Role;
  isActive: boolean;
  branchId: string | null;
  branchName: string | null;
  branchCode: string | null;
  branchIsActive: boolean | null;
  passwordHash: string;
};

/** Sign-in names are unique ignoring case, matching the unique index. */
export function findUserBySignInName(executor: Executor, signInName: string): SignInRecord | null {
  const row = executor
    .select({
      id: users.id,
      signInName: users.signInName,
      displayName: users.displayName,
      role: users.role,
      isActive: users.isActive,
      branchId: users.branchId,
      branchName: branches.name,
      branchCode: branches.code,
      branchIsActive: branches.isActive,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .leftJoin(branches, eq(branches.id, users.branchId))
    .where(sql`${users.signInName} = ${signInName} COLLATE NOCASE`)
    .get();
  return row ?? null;
}

export type PublishedAccount = {
  signInName: string;
  displayName: string;
  role: Role;
  branchName: string | null;
  isActive: boolean;
};

/**
 * The accounts the sign-in page publishes (FR-1, FR-32), with the active flag read from the
 * database so a deactivated one is shown as deactivated. Passwords are not read from here:
 * they are the constants in `demo-accounts.ts`.
 */
export function listPublishedAccounts(executor: Executor, userIds: string[]): PublishedAccount[] {
  if (userIds.length === 0) {
    return [];
  }
  return executor
    .select({
      userId: users.id,
      signInName: users.signInName,
      displayName: users.displayName,
      role: users.role,
      branchName: branches.name,
      isActive: users.isActive,
      branchIsActive: branches.isActive,
    })
    .from(users)
    .leftJoin(branches, eq(branches.id, users.branchId))
    .orderBy(asc(users.role), asc(users.signInName))
    .all()
    .filter((row) => userIds.includes(row.userId))
    .map((row) => ({
      signInName: row.signInName,
      displayName: row.displayName,
      role: row.role,
      branchName: row.branchName ?? null,
      isActive: row.isActive && row.branchIsActive !== false,
    }));
}
