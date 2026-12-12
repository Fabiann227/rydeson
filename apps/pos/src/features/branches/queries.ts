import 'server-only';
import { readTransaction } from '@/db/client';
import { DomainError } from '@/domain/errors';
import type { Actor } from '@/lib/actor';
import { resolveReadScope, type BranchScope } from '@/lib/scope';
import { findBranch, listBranchCounts, listBranches } from './repository';
import type { Branch, BranchList } from './schema';
import { MAX_BRANCHES } from './service';

/** Every branch with what blocks its deletion (FR-38). Owner only. */
export function list(scope: BranchScope): BranchList {
  return readTransaction((tx) => ({
    branches: listBranchCounts(tx, listBranches(tx, scope)),
    limits: { maxBranches: MAX_BRANCHES },
  }));
}

export function get(scope: BranchScope, branchId: string): Branch {
  const branch = readTransaction((tx) => findBranch(tx, scope, branchId));
  if (!branch) {
    throw new DomainError('not_found');
  }
  return branch;
}

/**
 * The branches an actor may pick from in a filter or a branch selector: all of them for the
 * owner, their own for a staff member.
 */
export function listSelectable(actor: Actor): Branch[] {
  const scope = resolveReadScope(actor, null);
  return readTransaction((tx) => listBranches(tx, scope));
}
