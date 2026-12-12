import 'server-only';
import { writeTransaction, type Executor } from '@/db/client';
import { DomainError, validationError } from '@/domain/errors';
import { appendActivity } from '@/features/activity/repository';
import { hashPassword } from '@/features/auth/service';
import { findBranch } from '@/features/branches/repository';
import type { Actor } from '@/lib/actor';
import { consumeCap } from '@/lib/caps';
import type { Clock } from '@/lib/clock';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  countAccounts,
  findAccount,
  findAccountIdBySignInName,
  insertStaffAccount,
  updateAccountRow,
} from './repository';
import type { CreateStaffRequest, StaffAccount, UpdateStaffRequest } from './schema';

/** FR-34: at most 24 accounts in total, the seeded five included. */
export const MAX_ACCOUNTS = 24;

function readBack(tx: Executor, userId: string): StaffAccount {
  const account = findAccount(tx, userId);
  if (!account) {
    throw new Error('The account that was just written could not be read back');
  }
  return account;
}

/** The target branch must exist and be active before a staff member is put there (FR-38). */
function assertBranchUsable(tx: Executor, branchId: string): void {
  const branch = findBranch(tx, ALL_BRANCHES, branchId);
  if (!branch) {
    throw validationError({ branchId: 'not_found' });
  }
  if (!branch.isActive) {
    throw validationError({ branchId: 'branch_inactive' });
  }
}

/**
 * FR-40. The password is hashed before the transaction opens, because bcrypt is asynchronous
 * and no `await` may appear inside a `BEGIN IMMEDIATE` transaction (architecture 6.6 rule 1).
 */
export async function createStaffAccount(
  input: CreateStaffRequest,
  actor: Actor,
  clock: Clock,
): Promise<{ account: StaffAccount; replayed: boolean }> {
  const passwordHash = await hashPassword(input.password);
  return writeTransaction((tx) => {
    const existing = findAccount(tx, input.id);
    if (existing) {
      return { account: existing, replayed: true };
    }
    const now = clock.now();
    consumeCap(tx, 'staff_accounts', now, countAccounts(tx));
    if (findAccountIdBySignInName(tx, input.signInName) !== null) {
      throw validationError({ signInName: 'sign_in_name_taken' });
    }
    assertBranchUsable(tx, input.branchId);

    insertStaffAccount(
      tx,
      {
        id: input.id,
        displayName: input.displayName,
        signInName: input.signInName,
        branchId: input.branchId,
        passwordHash,
      },
      now,
    );
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'staff_account_created',
      recordKind: 'staff_account',
      recordId: input.id,
      now,
    });
    return { account: readBack(tx, input.id), replayed: false };
  });
}

/**
 * FR-40: rename, move to another branch, deactivate. The owner's own account cannot be
 * changed through this endpoint, and no endpoint changes a password or a role.
 */
export function updateStaffAccount(
  userId: string,
  input: UpdateStaffRequest,
  actor: Actor,
  clock: Clock,
): StaffAccount {
  return writeTransaction((tx) => {
    const current = findAccount(tx, userId);
    if (!current || current.role !== 'staff') {
      // The owner row is not a staff account: it does not exist for this endpoint.
      throw new DomainError('not_found');
    }
    if (
      input.isActive !== undefined &&
      input.isActive !== current.isActive &&
      current.isProtected
    ) {
      throw new DomainError('account_protected');
    }
    if (input.branchId !== undefined) {
      assertBranchUsable(tx, input.branchId);
    }
    const now = clock.now();
    updateAccountRow(tx, userId, input, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'staff_account_updated',
      recordKind: 'staff_account',
      recordId: userId,
      now,
    });
    return readBack(tx, userId);
  });
}
