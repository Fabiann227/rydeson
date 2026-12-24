import { dateTime, money, negativeMoney, quantity } from '@/components/format';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { Sale } from '../schema';

/**
 * FR-19: the receipt, rendered from a stored sale and nothing else. It is the print target
 * (`data-receipt`): the print stylesheet shows this element only. No hooks, so the sale
 * screen (client) and the sale detail page (server) share it.
 */
export function Receipt({
  sale,
  messages,
  locale,
}: {
  sale: Sale;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.receipt;
  return (
    <div data-receipt className="text-sm">
      <p className="text-base font-bold">{messages.app.shopName}</p>
      <p>
        {formatMessage(messages.branches.named, {
          name: sale.branch.name,
          code: sale.branch.code,
        })}
      </p>

      <dl className="mt-2 space-y-1">
        <div className="flex gap-2">
          <dt className="text-ink-muted w-14 shrink-0">{text.saleNumber}</dt>
          <dd className="font-mono">{sale.saleNumber}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-ink-muted w-14 shrink-0">{text.time}</dt>
          <dd>{dateTime(sale.completedAt, locale)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-ink-muted w-14 shrink-0">{text.servedBy}</dt>
          <dd>
            {formatMessage(text.servedByValue, {
              name: sale.completedBy.displayName,
              role: messages.roles[sale.completedBy.role],
            })}
          </dd>
        </div>
      </dl>

      {sale.void ? (
        <p className="border-danger text-danger rounded-sm mt-3 border p-2 font-bold">
          {formatMessage(text.voided, {
            reason: messages.voidReasons[sale.void.reason],
            time: dateTime(sale.void.at, locale),
            role: messages.roles[sale.void.by.role],
          })}
        </p>
      ) : null}

      <ul aria-label={text.items} className="border-line mt-3 border-t">
        {sale.items.map((item) => (
          <li key={item.lineNumber} className="border-line border-b py-2">
            <p className="font-semibold break-words">{item.productName}</p>
            <p className="flex justify-between gap-4">
              <span className="text-ink-muted">
                {formatMessage(text.lineQuantity, {
                  qty: quantity(item.quantity),
                  price: money(item.unitPriceAmount),
                })}
              </span>
              <span className="pos-num">{money(item.lineTotalAmount)}</span>
            </p>
          </li>
        ))}
      </ul>

      <dl className="mt-2 space-y-1">
        <div className="flex justify-between gap-4">
          <dt>{text.subtotal}</dt>
          <dd className="pos-num">{money(sale.subtotalAmount)}</dd>
        </div>
        {sale.discount ? (
          <div className="flex justify-between gap-4">
            <dt>
              {sale.discount.type === 'percent'
                ? formatMessage(text.discountPercent, { percent: sale.discount.value })
                : text.discount}
            </dt>
            <dd className="pos-num">{negativeMoney(sale.discount.amount)}</dd>
          </div>
        ) : null}
        {/* FR-7, plan 13.2 item 5: a discount or a promo, named, never both. */}
        {sale.promo ? (
          <div className="flex justify-between gap-4">
            <dt>{formatMessage(text.promoLabel, { name: sale.promo.name })}</dt>
            <dd className="pos-num">{negativeMoney(sale.promoDiscountAmount)}</dd>
          </div>
        ) : null}
        {sale.taxRatePercent !== null ? (
          <div className="flex justify-between gap-4">
            <dt>{formatMessage(text.tax, { percent: sale.taxRatePercent })}</dt>
            <dd className="pos-num">{money(sale.taxAmount)}</dd>
          </div>
        ) : null}
        <div className="border-line flex justify-between gap-4 border-t pt-1 text-base font-bold">
          <dt>{text.total}</dt>
          <dd className="pos-num">{money(sale.totalAmount)}</dd>
        </div>
        <div className="flex justify-between gap-4 pt-1">
          <dt>{messages.paymentMethods[sale.payment.method]}</dt>
          <dd className="pos-num">{money(sale.payment.amountReceived)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>{text.change}</dt>
          <dd className="pos-num">{money(sale.payment.changeAmount)}</dd>
        </div>
      </dl>

      <p className="border-sim text-sim rounded-sm mt-3 border p-2 font-bold">
        {text.simulationNotice}
      </p>
    </div>
  );
}
