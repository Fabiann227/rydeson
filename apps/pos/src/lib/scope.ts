import { DomainError, validationError } from '@/domain/errors';
import { isUuid } from '@/domain/ids';
import type { Actor } from './actor';

/**
 * Which branches a request may see or write (architecture 8.3, ADR 0010). Resolved in this one
 * place and passed to every repository function that touches a branch-owned table.
 *
 * **Rule S.** A repository function that reads a branch-owned table takes `scope: BranchScope`
 * as the parameter after the executor and adds the `branch_id` predicate itself; one that
 * writes takes `branchId: string`. No caller may build that predicate.
 */
export type BranchScope =
  | { kind: 'all' }
  | { kind: 'one'; branchId: string }
  /** The owner's multi-branch selection on the report. Never empty. */
  | { kind: 'some'; branchIds: string[] };

export const ALL_BRANCHES: BranchScope = { kind: 'all' };

/**
 * Staff always read their own branch; a request naming another branch answers `404`, so a
 * staff session cannot learn that a record exists elsewhere (FR-41). The owner reads the
 * branches they named, or all of them when they name none.
 */
export function resolveReadScope(actor: Actor, requested: string | string[] | null): BranchScope {
  const asked = (Array.isArray(requested) ? requested : requested === null ? [] : [requested])
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter((value) => value !== '');

  if (actor.role === 'staff') {
    if (actor.branchId === null) {
      throw new DomainError('session_invalid');
    }
    if (asked.some((branchId) => branchId !== actor.branchId)) {
      throw new DomainError('not_found');
    }
    return { kind: 'one', branchId: actor.branchId };
  }
  const distinct = [...new Set(asked)];
  if (distinct.some((branchId) => !isUuid(branchId))) {
    throw new DomainError('not_found');
  }
  if (distinct.length === 0) {
    return ALL_BRANCHES;
  }
  return distinct.length === 1
    ? { kind: 'one', branchId: distinct[0] }
    : { kind: 'some', branchIds: distinct };
}

/**
 * The branch a new record belongs to. Staff may omit it or send their own; another branch
 * answers `404`. The owner must send it — `422` when missing. Whether the branch exists and
 * is active is settled by the service inside its transaction, which answers `404` or
 * `409 branch_inactive`.
 */
export function resolveWriteBranch(actor: Actor, requested: string | null | undefined): string {
  if (actor.role === 'staff') {
    if (actor.branchId === null) {
      throw new DomainError('session_invalid');
    }
    if (requested !== null && requested !== undefined && requested !== actor.branchId) {
      throw new DomainError('not_found');
    }
    return actor.branchId;
  }
  if (requested === null || requested === undefined) {
    throw validationError({ branchId: 'required' });
  }
  if (!isUuid(requested)) {
    throw new DomainError('not_found');
  }
  return requested;
}

/** True when the scope admits this branch. Used by detail reads after the record is loaded. */
export function scopeAdmits(scope: BranchScope, branchId: string): boolean {
  switch (scope.kind) {
    case 'all':
      return true;
    case 'one':
      return scope.branchId === branchId;
    case 'some':
      return scope.branchIds.includes(branchId);
  }
}

/** The branch ids a scope names, or `null` for every branch. */
export function scopeBranchIds(scope: BranchScope): string[] | null {
  switch (scope.kind) {
    case 'all':
      return null;
    case 'one':
      return [scope.branchId];
    case 'some':
      return scope.branchIds;
  }
}
