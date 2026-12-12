import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { messageOutbox } from '@/db/schema';
import type { OutboxEvent, OutboxReferenceKind } from '@/domain/outbox';
import type { Role } from '@/domain/permissions';
import type { Locale } from '@/domain/format';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';
import type { OutboxMessageView } from './schema';

/**
 * The simulated WhatsApp outbox's one append function (FR-64, ADR 0009).
 *
 * It is called **inside the caller's transaction**, so a stored message cannot disagree with
 * the record that caused it: either both are committed or neither is. `status` is the literal
 * `'not_sent'` and its CHECK admits no other value, so the schema is incapable of recording a
 * send, and nothing in the application reads these rows except the owner's page in slice 6.
 *
 * `messageText` is rendered by the caller from the message catalogue in the actor's language
 * and stored, so the owner sees exactly what would have been sent. `recipientLabel` is a role
 * and a branch name; the column's CHECK forbids six consecutive digits, so no telephone
 * number can be stored here however the application is configured (NFR-7).
 */
export type OutboxAppend = {
  event: OutboxEvent;
  /** The branch the message is about, or `null` for a business-wide one. */
  branchId: string | null;
  recipientRole: Role;
  recipientLabel: string;
  locale: Locale;
  messageText: string;
  referenceKind: OutboxReferenceKind;
  referenceId: string | null;
  now: Date;
};

export function appendOutboxMessage(tx: Executor, entry: OutboxAppend): void {
  tx.insert(messageOutbox)
    .values({
      event: entry.event,
      branchId: entry.branchId,
      recipientRole: entry.recipientRole,
      recipientLabel: entry.recipientLabel,
      locale: entry.locale,
      messageText: entry.messageText,
      status: 'not_sent',
      referenceKind: entry.referenceKind,
      referenceId: entry.referenceId,
      createdAt: entry.now,
    })
    .run();
}

/* -------------------------------------------------------------------------- */
/* The reader (FR-64). Owner only; no endpoint, only the page query.          */
/* -------------------------------------------------------------------------- */

export type OutboxFilter = {
  /** Instant bounds derived from the business-date range, half-open. */
  fromAt: number;
  toAtExclusive: number;
  event: OutboxEvent | null;
};

/**
 * Rule S: the `branch_id` predicate is built here from the scope, never by a caller. A scope
 * naming branches excludes the business-wide messages, for the same reason the activity log
 * does: they are not about the branch the owner selected.
 */
function filterCondition(scope: BranchScope, filter: OutboxFilter): SQL {
  const conditions: SQL[] = [
    sql`message_outbox.created_at >= ${filter.fromAt}`,
    sql`message_outbox.created_at < ${filter.toAtExclusive}`,
  ];
  const branchIds = scopeBranchIds(scope);
  if (branchIds !== null) {
    conditions.push(
      sql`message_outbox.branch_id IN (${sql.join(
        branchIds.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    );
  }
  if (filter.event) {
    conditions.push(sql`message_outbox.event = ${filter.event}`);
  }
  return sql.join(conditions, sql` AND `);
}

export function countOutboxMessages(
  executor: Executor,
  scope: BranchScope,
  filter: OutboxFilter,
): number {
  const row = executor.get<{ total: number }>(
    sql`SELECT COUNT(*) AS total FROM message_outbox WHERE ${filterCondition(scope, filter)}`,
  );
  return row?.total ?? 0;
}

type OutboxRow = {
  id: number;
  created_at: number;
  event: OutboxEvent;
  branch_id: string | null;
  branch_name: string | null;
  recipient_role: Role;
  recipient_label: string;
  locale: Locale;
  message_text: string;
  reference_kind: OutboxReferenceKind;
  reference_id: string | null;
};

/**
 * Newest first, with `id` as the tie-break for the same reason as the activity log: the two
 * halves of a deposit decision are appended in one transaction and share their instant.
 *
 * `status` is deliberately not selected. It has one possible value, the screen says so in
 * words, and a row that carried it would invite a reader to treat it as a variable.
 */
export function listOutboxMessages(
  executor: Executor,
  scope: BranchScope,
  filter: OutboxFilter,
  page: { limit: number; offset: number },
): OutboxMessageView[] {
  const rows = executor.all<OutboxRow>(sql`
    SELECT message_outbox.id, message_outbox.created_at, message_outbox.event,
           message_outbox.branch_id, branches.name AS branch_name,
           message_outbox.recipient_role, message_outbox.recipient_label,
           message_outbox.locale, message_outbox.message_text,
           message_outbox.reference_kind, message_outbox.reference_id
      FROM message_outbox
      LEFT JOIN branches ON branches.id = message_outbox.branch_id
     WHERE ${filterCondition(scope, filter)}
     ORDER BY message_outbox.created_at DESC, message_outbox.id DESC
     LIMIT ${page.limit} OFFSET ${page.offset}
  `);
  return rows.map((row) => ({
    id: row.id,
    at: new Date(row.created_at).toISOString(),
    event: row.event,
    branch:
      row.branch_id !== null && row.branch_name !== null
        ? { id: row.branch_id, name: row.branch_name }
        : null,
    recipientRole: row.recipient_role,
    recipientLabel: row.recipient_label,
    locale: row.locale,
    messageText: row.message_text,
    referenceKind: row.reference_kind,
    referenceId: row.reference_id,
  }));
}
