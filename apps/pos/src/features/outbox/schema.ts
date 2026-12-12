import { z } from 'zod';
import type { Locale } from '@/domain/format';
import { OUTBOX_EVENTS, type OutboxEvent, type OutboxReferenceKind } from '@/domain/outbox';
import type { Role } from '@/domain/permissions';
import { isBusinessDate } from '@/domain/time';

/** The same page size as the activity log; both are ledgers the owner scrolls (plan 13.28). */
export const OUTBOX_PAGE_SIZE = 50;

const businessDateSchema = z.string().refine(isBusinessDate, 'range_invalid_date');

/**
 * The URL parameters of `/pengaturan/pesan` (FR-64). `strictObject`: the screen is read-only
 * and these are all the filters it has, so an undeclared parameter is refused rather than
 * ignored. `cabang` is resolved to a `BranchScope` before the query, like every other
 * ledger (ADR 0010).
 */
export const outboxListParamsSchema = z.strictObject({
  from: businessDateSchema.optional(),
  to: businessDateSchema.optional(),
  event: z.enum(OUTBOX_EVENTS).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type OutboxListParams = z.infer<typeof outboxListParamsSchema>;

/**
 * One stored message as the owner reads it.
 *
 * There is no `status` field. The column exists, its CHECK admits the single value
 * `not_sent`, and the screen states that in words — but putting it in the shape would invite
 * a reader to branch on it, as though another value were possible. The absence is the point
 * of ADR 0009 restated in the type: nothing here can describe a message as sent.
 *
 * `recipientLabel` is a role and a branch name ("Staf Cabang Dago"). The column's CHECK
 * forbids six consecutive digits, so it cannot hold a telephone number (NFR-7, BR-6).
 */
export type OutboxMessageView = {
  id: number;
  /** ISO 8601 UTC. */
  at: string;
  event: OutboxEvent;
  /** The branch the message is about, with its name, or `null` for a business-wide one. */
  branch: { id: string; name: string } | null;
  recipientRole: Role;
  recipientLabel: string;
  /**
   * The language the text was composed in, at the moment of the event. It is stored rather
   * than re-rendered, because what the owner must see is what **would have been sent**
   * (architecture 10.4), and that was composed in the language of whoever caused it.
   */
  locale: Locale;
  messageText: string;
  referenceKind: OutboxReferenceKind;
  referenceId: string | null;
};

export type OutboxList = {
  range: { from: string; to: string };
  event: OutboxEvent | null;
  branchId: string | null;
  /** As on the activity log: the page shown, and the page the address asked for. */
  page: number;
  pageRequested: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** Whether any row on this page was composed in a language other than the one being read. */
  hasOtherLanguage: boolean;
  items: OutboxMessageView[];
};
