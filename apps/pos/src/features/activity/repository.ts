import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { activityLog } from '@/db/schema';
import {
  isBusinessWideAction,
  type ActivityAction,
  type ActivityRecordKind,
} from '@/domain/activity';
import type { Role } from '@/domain/permissions';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';
import type { ActivityActorOption, ActivityEntryView, ActivityPlace } from './schema';

/**
 * The activity log's one append function (FR-61). Called inside the caller's transaction, so
 * an entry exists exactly when the write it describes was committed.
 *
 * Nothing in the API can write here except through this function, and
 * `activity_log_no_update` makes the table append-only. The reader below is slice 6's, and
 * it is a reader in the strict sense: there is no update, no delete and no endpoint.
 */
export type ActivityEntry = {
  actorUserId: string;
  actorRole: Role;
  /**
   * The branch the record belongs to, or `null` for the business as a whole. An action listed
   * in `BUSINESS_WIDE_ACTIONS` is forced to `null`: every foreign key is `ON DELETE RESTRICT`
   * and this table is append-only, so an entry naming the branch it created would make
   * deleting that branch impossible forever.
   */
  branchId: string | null;
  action: ActivityAction;
  recordKind: ActivityRecordKind;
  recordId: string | null;
  now: Date;
};

export function appendActivity(tx: Executor, entry: ActivityEntry): void {
  tx.insert(activityLog)
    .values({
      actorUserId: entry.actorUserId,
      actorRole: entry.actorRole,
      branchId: isBusinessWideAction(entry.action) ? null : entry.branchId,
      action: entry.action,
      recordKind: entry.recordKind,
      recordId: entry.recordId,
      createdAt: entry.now,
    })
    .run();
}

/* -------------------------------------------------------------------------- */
/* The reader (FR-61). Owner only; no endpoint, only the page query.          */
/* -------------------------------------------------------------------------- */

export type ActivityFilter = {
  /** Instant bounds derived from the business-date range, half-open. */
  fromAt: number;
  toAtExclusive: number;
  action: ActivityAction | null;
  actorUserId: string | null;
};

/**
 * Rule S: the `branch_id` predicate is built here from the scope and never by a caller.
 *
 * A scope naming branches excludes the entries with no branch at all — a business-wide
 * change and a central-store movement did not happen at the branch the owner selected, and
 * showing them under its name would be a false statement about where they happened. The
 * whole-business scope has no predicate and so shows all three kinds.
 */
function filterCondition(scope: BranchScope, filter: ActivityFilter): SQL {
  const conditions: SQL[] = [
    sql`activity_log.created_at >= ${filter.fromAt}`,
    sql`activity_log.created_at < ${filter.toAtExclusive}`,
  ];
  const branchIds = scopeBranchIds(scope);
  if (branchIds !== null) {
    conditions.push(
      sql`activity_log.branch_id IN (${sql.join(
        branchIds.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    );
  }
  if (filter.action) {
    conditions.push(sql`activity_log.action = ${filter.action}`);
  }
  if (filter.actorUserId) {
    conditions.push(sql`activity_log.actor_user_id = ${filter.actorUserId}`);
  }
  return sql.join(conditions, sql` AND `);
}

export function countActivity(
  executor: Executor,
  scope: BranchScope,
  filter: ActivityFilter,
): number {
  const row = executor.get<{ total: number }>(
    sql`SELECT COUNT(*) AS total FROM activity_log WHERE ${filterCondition(scope, filter)}`,
  );
  return row?.total ?? 0;
}

/** The two figures of the band: how many distinct accounts acted, and how many actions. */
export function countActivityDistinct(
  executor: Executor,
  scope: BranchScope,
  filter: ActivityFilter,
): { actors: number; actions: number } {
  const row = executor.get<{ actors: number; actions: number }>(sql`
    SELECT COUNT(DISTINCT actor_user_id) AS actors, COUNT(DISTINCT action) AS actions
      FROM activity_log WHERE ${filterCondition(scope, filter)}
  `);
  return { actors: row?.actors ?? 0, actions: row?.actions ?? 0 };
}

/**
 * The accounts the "Akun" filter offers: the ones that really appear in the log in this
 * scope and range, so the select never offers an option that yields nothing. The actor
 * filter itself is left out of the condition — otherwise choosing an account would reduce
 * the list to that one account and there would be no way back to another.
 */
export function listActivityActors(
  executor: Executor,
  scope: BranchScope,
  filter: ActivityFilter,
): ActivityActorOption[] {
  const rows = executor.all<{ user_id: string; display_name: string; role: Role }>(sql`
    SELECT DISTINCT users.id AS user_id, users.display_name, users.role
      FROM activity_log
      JOIN users ON users.id = activity_log.actor_user_id
     WHERE ${filterCondition(scope, { ...filter, actorUserId: null })}
     ORDER BY users.role, users.display_name
  `);
  return rows.map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    role: row.role,
  }));
}

type ActivityRow = {
  id: number;
  created_at: number;
  actor_user_id: string;
  actor_name: string;
  actor_role: Role;
  branch_id: string | null;
  branch_name: string | null;
  action: ActivityAction;
  record_kind: ActivityRecordKind;
  record_id: string | null;
};

/** Where the entry happened, from the one nullable column plus the action (see `schema.ts`). */
function placeOf(row: ActivityRow): ActivityPlace {
  if (row.branch_id !== null && row.branch_name !== null) {
    return { kind: 'branch', branchId: row.branch_id, branchName: row.branch_name };
  }
  return isBusinessWideAction(row.action) ? { kind: 'business' } : { kind: 'central' };
}

/**
 * Newest first. `id` is an autoincrement integer, so it both breaks ties on an identical
 * instant and gives the order a total ordering: two entries appended inside one transaction
 * share `created_at` to the millisecond, and without the tie-break a page boundary between
 * them could show one of them twice and the other never.
 */
export function listActivityEntries(
  executor: Executor,
  scope: BranchScope,
  filter: ActivityFilter,
  page: { limit: number; offset: number },
): ActivityEntryView[] {
  const rows = executor.all<ActivityRow>(sql`
    SELECT activity_log.id, activity_log.created_at, activity_log.actor_user_id,
           users.display_name AS actor_name, activity_log.actor_role,
           activity_log.branch_id, branches.name AS branch_name,
           activity_log.action, activity_log.record_kind, activity_log.record_id
      FROM activity_log
      JOIN users ON users.id = activity_log.actor_user_id
      LEFT JOIN branches ON branches.id = activity_log.branch_id
     WHERE ${filterCondition(scope, filter)}
     ORDER BY activity_log.created_at DESC, activity_log.id DESC
     LIMIT ${page.limit} OFFSET ${page.offset}
  `);
  return rows.map((row) => ({
    id: row.id,
    at: new Date(row.created_at).toISOString(),
    actorUserId: row.actor_user_id,
    actorName: row.actor_name,
    actorRole: row.actor_role,
    place: placeOf(row),
    action: row.action,
    recordKind: row.record_kind,
    recordId: row.record_id,
  }));
}
