import { money, quantity } from '@/components/format';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import { promoPeriodText, promoRuleText } from '../caption';
import type { PromoForStaff } from '../schema';

/**
 * One promo as staff read it: the name, **the terms as prose**, the rule in words, the period
 * and how much of the maximum is left (04-ui-plan.md 13.2.6 and 13.7).
 *
 * The same component serves Kasir's promo panel and the Klaim Promo screen, so the terms a
 * cashier reads with a customer in front of them cannot differ from the terms on the menu
 * screen. The terms are never clamped: a promise the customer has read must be readable whole.
 *
 * It takes `messages` and `locale` as props rather than reading a hook, because one caller is
 * a client component and the other is a server component. It holds no state and no cost
 * field — there is none on `PromoForStaff` (architecture 8.4).
 */
export function PromoRowBody({
  promo,
  messages,
  locale,
  atLimit,
  extra,
}: {
  promo: PromoForStaff;
  messages: Messages;
  locale: Locale;
  atLimit: boolean;
  /** A line the screen adds under the figures, such as the claims at this branch. */
  extra?: string;
}) {
  const text = messages.claimPromo;
  return (
    <div className="min-w-0 space-y-1">
      <p className={`text-base font-bold ${atLimit ? 'text-ink-muted' : ''}`}>{promo.name}</p>
      <p className="text-sm break-words whitespace-pre-line">{promo.terms}</p>
      <p className="text-sm font-semibold">{promoRuleText(promo.rule, locale)}</p>
      <p className="text-ink-muted text-sm">
        {formatMessage(text.period, {
          period: promoPeriodText(promo.startsOn, promo.endsOn, locale),
        })}
      </p>
      <p className={`pos-num text-sm ${atLimit ? 'text-ink font-bold' : 'text-ink-muted'}`}>
        {atLimit
          ? formatMessage(text.atLimit, { n: quantity(promo.maxClaims) })
          : formatMessage(text.claimsOf, {
              used: quantity(promo.claimsUsed),
              max: quantity(promo.maxClaims),
            })}
      </p>
      {extra === undefined ? null : <p className="text-ink-muted text-sm">{extra}</p>}
    </div>
  );
}

/** What one claim would take off a given subtotal, for the panel's preview line. */
export function promoPreviewText(
  discountAmount: number,
  totalAmount: number,
  messages: Messages,
): string {
  return formatMessage(messages.checkout.promoPreview, {
    discount: money(discountAmount),
    total: money(totalAmount),
  });
}
