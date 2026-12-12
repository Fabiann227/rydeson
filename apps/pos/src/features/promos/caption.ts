import { formatDate, formatRupiah, type Locale } from '@/domain/format';
import type { PromoRule } from '@/domain/promo';
import { formatMessage, getMessages } from '@/messages';

/**
 * FR-57, ADR 0009 integration 3: the copy-ready text of a promo, **derived at read time**.
 *
 * It is not stored anywhere, so it can never drift from the promo it describes, and there is
 * no table, column, schedule or token that could hold it. The owner copies it and posts it
 * themselves; the application publishes nothing and has no code that could.
 *
 * Pure: the words come from the message catalogue, which is data, and everything else from
 * the promo. It lives in the feature rather than in `src/domain/` because `src/domain/`
 * imports nothing, and the catalogue is the one thing this function needs (architecture
 * section 4 gives "caption text" to `features/promos`; section 9 listed it under `domain`).
 */

/** "Potongan 15%" / "Potongan Rp 5.000" — the rule in words, for a table or a list row. */
export function promoRuleText(rule: PromoRule, locale: Locale): string {
  const text = getMessages(locale).promos;
  return rule.type === 'percent'
    ? formatMessage(text.rulePercent, { percent: rule.value })
    : formatMessage(text.ruleAmount, { amount: formatRupiah(rule.value) });
}

/** The bare rule without its label, for the caption's own line. */
export function promoRuleValueText(rule: PromoRule): string {
  return rule.type === 'percent' ? `${rule.value}%` : formatRupiah(rule.value);
}

/** "1 Des 2026 – 7 Des 2026", and one date when the promo runs for a single day. */
export function promoPeriodText(startsOn: string, endsOn: string, locale: Locale): string {
  const from = formatDate(startsOn, locale);
  return startsOn === endsOn ? from : `${from} – ${formatDate(endsOn, locale)}`;
}

export function promoCaption(
  promo: { name: string; terms: string; rule: PromoRule; startsOn: string; endsOn: string },
  branchNames: string[],
  locale: Locale,
): string {
  const text = getMessages(locale).promos;
  return formatMessage(text.captionTemplate, {
    name: promo.name,
    terms: promo.terms,
    rule: promoRuleValueText(promo.rule),
    period: promoPeriodText(promo.startsOn, promo.endsOn, locale),
    branches: branchNames.join(', '),
  });
}
