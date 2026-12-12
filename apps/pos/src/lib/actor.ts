import 'server-only';
import { eq } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { branches, users } from '@/db/schema';
import { DomainError } from '@/domain/errors';
import type { Role } from '@/domain/permissions';
import type { SessionData } from './session';

/**
 * Who is making this request, read from the database on every request (ADR 0010).
 *
 * The sealed cookie carries `{ userId, role }` and nothing else. A sealed cookie cannot be
 * revoked, and FR-40 requires that moving a staff member changes what they may read from the
 * next request and that a deactivated account's session stops working at the next request.
 * So the branch and the active flag are never in the cookie: they are loaded here.
 */
export type Actor = {
  userId: string;
  role: Role;
  displayName: string;
  /** `null` only for the owner, who is not bound to a branch. */
  branchId: string | null;
  branchName: string | null;
  branchCode: string | null;
};

/**
 * One primary-key read plus one join to `branches`.
 *
 * Throws `session_invalid` — which the API wrapper answers with `401`, never `403`, and pages
 * answer with a redirect to sign-in — when the account is gone, is inactive, when the role
 * differs from the seal's (a forged or stale cookie), or when a staff member's branch is
 * inactive.
 */
export function loadActor(executor: Executor, session: SessionData): Actor {
  const row = executor
    .select({
      userId: users.id,
      role: users.role,
      displayName: users.displayName,
      isActive: users.isActive,
      branchId: users.branchId,
      branchName: branches.name,
      branchCode: branches.code,
      branchIsActive: branches.isActive,
    })
    .from(users)
    .leftJoin(branches, eq(branches.id, users.branchId))
    .where(eq(users.id, session.userId))
    .get();

  if (!row || !row.isActive || row.role !== session.role) {
    throw new DomainError('session_invalid');
  }
  if (row.role === 'staff' && (row.branchId === null || !row.branchIsActive)) {
    throw new DomainError('session_invalid');
  }
  return {
    userId: row.userId,
    role: row.role,
    displayName: row.displayName,
    branchId: row.branchId,
    branchName: row.branchName ?? null,
    branchCode: row.branchCode ?? null,
  };
}
