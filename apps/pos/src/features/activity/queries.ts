import 'server-only';
import { readTransaction } from '@/db/client';
import { validationError } from '@/domain/errors';
import { businessDateBounds, businessDateOf, earliestHistoryDate } from '@/domain/time';
import type { Clock } from '@/lib/clock';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';
import {
  countActivity,
  countActivityDistinct,
  listActivityActors,
  listActivityEntries,
  type ActivityFilter,
} from './repository';
import { ACTIVITY_PAGE_SIZE, type ActivityList, type ActivityListParams } from './schema';

/**
 * The range in force. One date given means that date; neither means the whole history the
 * demo holds, which is what an audit screen should open on.
 *
 * `activity_log` stores an instant and no business date, so the range is converted to
 * half-open instant bounds with the one WIB definition `domain/time` already owns. No second
 * notion of a day is introduced here.
 */
function resolveFilter(
  params: ActivityListParams,
  today: string,
): ActivityFilter & {
  from: string;
  to: string;
} {
  const from = params.from ?? params.to ?? earliestHistoryDate(today);
  const to = params.to ?? params.from ?? today;
  if (to < from) {
    throw validationError({ to: 'range_end_before_start' });
  }
  return {
    from,
    to,
    fromAt: businessDateBounds(from).start.getTime(),
    toAtExclusive: businessDateBounds(to).endExclusive.getTime(),
    action: params.action ?? null,
    actorUserId: params.actorUserId ?? null,
  };
}

/**
 * The owner's activity log (FR-61): newest first, 50 per page, filtered by range, branch,
 * account and action.
 *
 * **A page past the last one is served the last page**, not an empty one. The alternative —
 * honouring the number and showing nothing — is what makes `/transaksi?page=9999` claim
 * "Menampilkan 499.901–1.234 dari 1.234", a range that cannot exist (QA open item). Clamping
 * here means every figure the screen prints is true of what is on it, and `pageRequested`
 * lets the screen say that the address was adjusted rather than pretend it was not.
 */
export function listActivity(
  params: ActivityListParams,
  scope: BranchScope,
  clock: Clock,
): ActivityList {
  const filter = resolveFilter(params, businessDateOf(clock.now()));
  const pageRequested = params.page ?? 1;
  const branchIds = scopeBranchIds(scope);
  return readTransaction((tx) => {
    const totalItems = countActivity(tx, scope, filter);
    const totalPages = Math.max(1, Math.ceil(totalItems / ACTIVITY_PAGE_SIZE));
    const page = Math.min(pageRequested, totalPages);
    const distinct = countActivityDistinct(tx, scope, filter);
    return {
      range: { from: filter.from, to: filter.to },
      action: filter.action,
      actorUserId: filter.actorUserId,
      branchId: branchIds !== null && branchIds.length === 1 ? branchIds[0] : null,
      page,
      pageRequested,
      pageSize: ACTIVITY_PAGE_SIZE,
      totalItems,
      totalPages,
      actorCount: distinct.actors,
      actionCount: distinct.actions,
      actors: listActivityActors(tx, scope, filter),
      items: listActivityEntries(tx, scope, filter, {
        limit: ACTIVITY_PAGE_SIZE,
        offset: (page - 1) * ACTIVITY_PAGE_SIZE,
      }),
    };
  });
}
