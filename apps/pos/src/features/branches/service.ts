import 'server-only';
import { writeTransaction, type Executor } from '@/db/client';
import { DomainError, validationError } from '@/domain/errors';
import { appendActivity } from '@/features/activity/repository';
import type { Actor } from '@/lib/actor';
import { consumeCap } from '@/lib/caps';
import type { Clock } from '@/lib/clock';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  countBranches,
  deleteBranchRow,
  findBranch,
  findBranchBlockers,
  findBranchIdByCode,
  findBranchIdByName,
  insertBranch,
  updateBranchRow,
} from './repository';
import type { Branch, CreateBranchRequest, UpdateBranchRequest } from './schema';

/** FR-34: at most 8 branches, the seeded four included. */
export const MAX_BRANCHES = 8;

function readBack(tx: Executor, branchId: string): Branch {
  const branch = findBranch(tx, ALL_BRANCHES, branchId);
  if (!branch) {
    throw new Error('The branch that was just written could not be read back');
  }
  return branch;
}

function collectNameProblems(
  tx: Executor,
  candidate: { code?: string; name?: string },
  ownBranchId: string | null,
): Record<string, string> {
  const fields: Record<string, string> = {};
  if (candidate.code !== undefined) {
    const holder = findBranchIdByCode(tx, candidate.code);
    if (holder !== null && holder !== ownBranchId) {
      fields.code = 'code_taken';
    }
  }
  if (candidate.name !== undefined) {
    const holder = findBranchIdByName(tx, candidate.name);
    if (holder !== null && holder !== ownBranchId) {
      fields.name = 'name_taken';
    }
  }
  if (Object.keys(fields).length > 0) {
    throw validationError(fields);
  }
  return fields;
}

/**
 * FR-38. A new branch starts active, unprotected, and with a balance row for every tracked
 * product and supply item plus a petty-cash account, all at 0 (see the repository).
 *
 * The activity entry carries `branch_id = NULL`: an entry naming the branch it created would
 * make `DELETE /api/v1/branches/{id}` impossible forever.
 */
export function createBranch(
  input: CreateBranchRequest,
  actor: Actor,
  clock: Clock,
): { branch: Branch; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findBranch(tx, ALL_BRANCHES, input.id);
    if (existing) {
      return { branch: existing, replayed: true };
    }
    const now = clock.now();
    consumeCap(tx, 'branches', now, countBranches(tx));
    collectNameProblems(tx, input, null);

    insertBranch(
      tx,
      {
        id: input.id,
        code: input.code,
        name: input.name,
        city: input.city,
        taxEnabled: input.taxEnabled,
        taxRatePercent: input.taxRatePercent,
      },
      now,
    );
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'branch_created',
      recordKind: 'branch',
      recordId: input.id,
      now,
    });
    return { branch: readBack(tx, input.id), replayed: false };
  });
}

/** FR-38, FR-36: rename, move city, switch the branch's tax, activate or deactivate. */
export function updateBranch(
  branchId: string,
  input: UpdateBranchRequest,
  actor: Actor,
  clock: Clock,
): Branch {
  return writeTransaction((tx) => {
    const current = findBranch(tx, ALL_BRANCHES, branchId);
    if (!current) {
      throw new DomainError('not_found');
    }
    if (
      input.isActive !== undefined &&
      input.isActive !== current.isActive &&
      current.isProtected
    ) {
      throw new DomainError('branch_protected');
    }
    collectNameProblems(tx, input, branchId);

    const now = clock.now();
    updateBranchRow(tx, branchId, input, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'branch_updated',
      recordKind: 'branch',
      recordId: branchId,
      now,
    });
    return readBack(tx, branchId);
  });
}

/** FR-38: only a branch with no record of its own can be deleted. */
export function deleteBranch(branchId: string, actor: Actor, clock: Clock): void {
  writeTransaction((tx) => {
    const current = findBranch(tx, ALL_BRANCHES, branchId);
    if (!current) {
      throw new DomainError('not_found');
    }
    if (current.isProtected) {
      throw new DomainError('branch_protected');
    }
    const blockers = findBranchBlockers(tx, branchId);
    if (blockers.length > 0) {
      throw new DomainError('branch_not_empty', {
        details: { kind: 'branch_not_empty', blockers },
      });
    }
    const now = clock.now();
    // Logged before the delete, with branch_id NULL, so the entry survives the row it names.
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'branch_deleted',
      recordKind: 'branch',
      recordId: branchId,
      now,
    });
    deleteBranchRow(tx, branchId);
  });
}
