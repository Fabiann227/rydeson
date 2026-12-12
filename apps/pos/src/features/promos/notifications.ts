import 'server-only';
import { formatDate, type Locale } from '@/domain/format';
import { appendOutboxMessage } from '@/features/outbox/repository';
import { formatMessage, getMessages } from '@/messages';
import type { Executor } from '@/db/client';

/**
 * The one outbox event slice 5 appends: `promo_limit_reached`, to the owner, when the claim
 * that has just succeeded was the last one the promo allowed (architecture 10.4, event 6).
 *
 * It is appended **inside the sale's transaction**, so the message cannot exist without the
 * claim that caused it and the claim cannot exist without the message. The text is rendered
 * from the catalogue in the actor's language and stored, so the owner's `/pengaturan/pesan`
 * shows exactly what would have been sent. Nothing sends it: `status` is the literal
 * `not_sent` and its CHECK admits no other value (NFR-16).
 *
 * This event **can** be produced inside a request, unlike slice 4's `no_clock_in`: reaching a
 * limit is something the request itself does, and the request knows it did.
 */
export function appendPromoLimitReached(
  tx: Executor,
  promo: { id: string; name: string; maxClaims: number },
  context: { branchName: string; businessDate: string },
  locale: Locale,
  now: Date,
): void {
  const text = getMessages(locale).outbox;
  appendOutboxMessage(tx, {
    event: 'promo_limit_reached',
    // A promo spans branches; the message is about the promo, so it names no branch of its own.
    branchId: null,
    recipientRole: 'owner',
    recipientLabel: text.recipientOwner,
    locale,
    messageText: formatMessage(text.promoLimitReached, {
      promo: promo.name,
      claims: promo.maxClaims,
      branch: context.branchName,
      date: formatDate(context.businessDate, locale),
    }),
    referenceKind: 'promo',
    referenceId: promo.id,
    now,
  });
}
