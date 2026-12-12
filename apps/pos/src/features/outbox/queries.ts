import 'server-only';
import { readTransaction } from '@/db/client';
import { validationError } from '@/domain/errors';
import type { Locale } from '@/domain/format';
import { businessDateBounds, businessDateOf, earliestHistoryDate } from '@/domain/time';
import type { Clock } from '@/lib/clock';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';
import { countOutboxMessages, listOutboxMessages, type OutboxFilter } from './repository';
import { OUTBOX_PAGE_SIZE, type OutboxList, type OutboxListParams } from './schema';

function resolveFilter(
  params: OutboxListParams,
  today: string,
): OutboxFilter & { from: string; to: string } {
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
    event: params.event ?? null,
  };
}

/**
 * The simulated WhatsApp outbox as the owner reads it (FR-64): newest first, 50 per page,
 * filtered by range, branch and event.
 *
 * Nothing in this module writes, sends, retries or marks anything. There is no endpoint
 * behind it either: the only writer of `message_outbox` is `appendOutboxMessage`, called
 * inside the transaction of the event that caused the message (ADR 0009).
 *
 * The page is clamped to the last page, as on the activity log, so the result line can never
 * describe a range of rows that does not exist.
 */
export function listOutbox(
  params: OutboxListParams,
  scope: BranchScope,
  clock: Clock,
  readingLocale: Locale,
): OutboxList {
  const filter = resolveFilter(params, businessDateOf(clock.now()));
  const pageRequested = params.page ?? 1;
  const branchIds = scopeBranchIds(scope);
  return readTransaction((tx) => {
    const totalItems = countOutboxMessages(tx, scope, filter);
    const totalPages = Math.max(1, Math.ceil(totalItems / OUTBOX_PAGE_SIZE));
    const page = Math.min(pageRequested, totalPages);
    const items = listOutboxMessages(tx, scope, filter, {
      limit: OUTBOX_PAGE_SIZE,
      offset: (page - 1) * OUTBOX_PAGE_SIZE,
    });
    return {
      range: { from: filter.from, to: filter.to },
      event: filter.event,
      branchId: branchIds !== null && branchIds.length === 1 ? branchIds[0] : null,
      page,
      pageRequested,
      pageSize: OUTBOX_PAGE_SIZE,
      totalItems,
      totalPages,
      hasOtherLanguage: items.some((message) => message.locale !== readingLocale),
      items,
    };
  });
}
