import Link from 'next/link';
import { StatusText, TableScroll, type Tone } from '@/components/data-views';
import { money, quantity } from '@/components/format';
import type { Locale } from '@/domain/format';
import type { PromoStatus } from '@/domain/promo';
import { formatMessage, type Messages } from '@/messages';
import { promoPeriodText, promoRuleText } from '../caption';
import type { PromoView } from '../schema';

/**
 * The promo table of 04-ui-plan.md 13.25. Every state is a **word** — "Belum mulai",
 * "Berjalan", "Selesai", "Batas tercapai", "Nonaktif" — and the tone only reinforces it
 * (plan section 15), so a promo that has quietly reached its limit cannot be missed by a
 * reader who sees no colour.
 */
const STATUS_TONE: Record<PromoStatus, Tone> = {
  not_started: 'muted',
  running: 'success',
  finished: 'muted',
  limit_reached: 'low',
  inactive: 'muted',
};

export function PromosTable({
  promos,
  messages,
  locale,
}: {
  promos: PromoView[];
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.promos;
  return (
    <TableScroll label={text.title}>
      <table className="data-table">
        <caption className="sr-only">{text.title}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnPromo}</th>
            <th scope="col">{text.columnRule}</th>
            <th scope="col">{text.columnPeriod}</th>
            <th scope="col">{text.columnBranches}</th>
            <th scope="col" className="is-number">
              {text.columnClaims}
            </th>
            <th scope="col" className="is-number">
              {text.columnDiscountGiven}
            </th>
            <th scope="col">{text.columnStatus}</th>
          </tr>
        </thead>
        <tbody>
          {promos.map((promo) => (
            <tr key={promo.id} className={promo.isActive ? '' : 'text-ink-muted'}>
              <th scope="row">
                <Link href={`/promo/${promo.id}`} className="pos-link">
                  {promo.name}
                </Link>
              </th>
              <td>{promoRuleText(promo.rule, locale)}</td>
              <td className="pos-num whitespace-nowrap">
                {promoPeriodText(promo.startsOn, promo.endsOn, locale)}
              </td>
              <td>{formatMessage(text.branchCount, { n: quantity(promo.branches.length) })}</td>
              <td className="is-number pos-num">
                {formatMessage(text.claimsOf, {
                  used: quantity(promo.claimsUsed),
                  max: quantity(promo.maxClaims),
                })}
              </td>
              <td className="is-number pos-num">{money(promo.discountGivenAmount)}</td>
              <td>
                <StatusText
                  word={messages.promoStatuses[promo.status]}
                  tone={STATUS_TONE[promo.status]}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}
