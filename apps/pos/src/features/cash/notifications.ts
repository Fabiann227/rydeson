import 'server-only';
import type { Executor } from '@/db/client';
import { formatDate, formatRupiah, formatSignedRupiah, type Locale } from '@/domain/format';
import { appendOutboxMessage } from '@/features/outbox/repository';
import { formatMessage, getMessages } from '@/messages';
import type { DepositRecord } from './repository';

/**
 * The two outbox events slice 3 appends (architecture 10.4, event 1 of the four simulated
 * integrations): `deposit_submitted` to the owner and `deposit_decided` to the branch's staff.
 *
 * Both are appended **inside the transaction** of the thing they describe, so a message can
 * never exist without its deposit or a deposit without its message. The text is rendered from
 * the message catalogue in the actor's language at append time and stored, so the owner's
 * `/pengaturan/pesan` shows exactly what would have been sent. Nothing sends it: the
 * `status` column admits only `not_sent` and no code path makes an outbound request (NFR-16).
 */

/** "Pemilik" / "Owner": a role, never a telephone number (NFR-7). */
function ownerLabel(locale: Locale): string {
  return getMessages(locale).outbox.recipientOwner;
}

/** "Staf Cabang Dago" / "Branch staff — Cabang Dago": a role and a branch name. */
function staffLabel(locale: Locale, branchName: string): string {
  return formatMessage(getMessages(locale).outbox.recipientStaff, { branch: branchName });
}

export function appendDepositSubmitted(
  tx: Executor,
  deposit: DepositRecord,
  locale: Locale,
  now: Date,
): void {
  const text = getMessages(locale).outbox;
  appendOutboxMessage(tx, {
    event: 'deposit_submitted',
    branchId: deposit.branchId,
    recipientRole: 'owner',
    recipientLabel: ownerLabel(locale),
    locale,
    messageText: formatMessage(text.depositSubmitted, {
      branch: deposit.branchName,
      date: formatDate(deposit.businessDate, locale),
      amount: formatRupiah(deposit.amount),
      expected: formatSignedRupiah(deposit.expectedCashAmount),
      variance: formatSignedRupiah(deposit.varianceAmount),
    }),
    referenceKind: 'deposit',
    referenceId: deposit.id,
    now,
  });
}

export function appendDepositDecided(
  tx: Executor,
  deposit: DepositRecord,
  locale: Locale,
  now: Date,
): void {
  const messages = getMessages(locale);
  const text = messages.outbox;
  const messageText =
    deposit.status === 'confirmed'
      ? formatMessage(text.depositConfirmed, {
          branch: deposit.branchName,
          date: formatDate(deposit.businessDate, locale),
          amount: formatRupiah(deposit.amount),
          variance: formatSignedRupiah(deposit.varianceAmount),
        })
      : formatMessage(text.depositRejected, {
          branch: deposit.branchName,
          date: formatDate(deposit.businessDate, locale),
          amount: formatRupiah(deposit.amount),
          reason:
            deposit.rejectReason === null
              ? messages.common.none
              : messages.depositRejectReasons[deposit.rejectReason],
        });
  appendOutboxMessage(tx, {
    event: 'deposit_decided',
    branchId: deposit.branchId,
    recipientRole: 'staff',
    recipientLabel: staffLabel(locale, deposit.branchName),
    locale,
    messageText,
    referenceKind: 'deposit',
    referenceId: deposit.id,
    now,
  });
}
