import Link from 'next/link';
import { quantity } from '@/components/format';
import { withQuery } from '@/components/range-picker';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { SupplyCard } from '../schema';
import { SupplyEntryForm } from './supply-entry-form';
import { SupplyLedger, SupplyState, supplyCardHref } from './supply-views';

/**
 * One supply balance explained and changed (04-ui-plan.md 13.16): the figure at display size
 * with its state in words and its unit, the entry form whose live preview makes a
 * confirmation step unnecessary, and the ledger with its running balance.
 */
export function SupplyCardPanel({
  card,
  messages,
  locale,
}: {
  card: SupplyCard;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.supplyStock;
  const cardPath = `/monitor-stok/pusat/${card.item.id}`;
  // The location travels in the query, so paging keeps the branch the card is showing.
  const lokasi = card.location.isCentral ? undefined : card.location.key;

  return (
    <>
      <p className="mb-3 lg:hidden">
        <Link href="/monitor-stok/bahan" className="pos-link inline-flex min-h-11 items-center">
          {text.backToList}
        </Link>
      </p>
      <h2 id="kartu-judul" className="text-xl font-semibold">
        {formatMessage(text.cardTitle, { item: card.item.name, place: card.location.name })}
      </h2>
      <p className="text-ink-muted text-sm">
        {formatMessage(text.unitLine, { unit: messages.supplyUnits[card.item.unit] })}
      </p>

      <p className="pos-label mt-4">{text.current}</p>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="pos-num text-4xl">{quantity(card.quantityOnHand)}</span>
        <SupplyState
          quantityOnHand={card.quantityOnHand}
          isLowStock={card.isLowStock}
          messages={messages}
        />
      </p>
      <p className="text-ink-muted text-sm">
        {formatMessage(text.thresholdLine, { n: quantity(card.lowStockThreshold) })}
      </p>

      {card.otherLocations.length > 0 ? (
        <section aria-labelledby="lokasi-lain" className="mt-4">
          <h3 id="lokasi-lain" className="pos-label mb-1">
            {messages.supplyItems.balancesHeading}
          </h3>
          <ul className="text-sm">
            {card.otherLocations.map((row) => (
              <li key={row.stockLocation} className="flex justify-between gap-3 py-1">
                <Link
                  href={supplyCardHref(row)}
                  className="pos-link inline-flex min-h-11 items-center"
                >
                  {row.locationName}
                </Link>
                <span className="pos-num self-center">{quantity(row.quantityOnHand)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="catat-bahan" className="border-line mt-6 border-t pt-4">
        <h3 id="catat-bahan" className="pos-label mb-3">
          {text.entryHeading}
        </h3>
        <SupplyEntryForm
          key={`${card.location.key}:${card.item.id}`}
          stockLocation={card.location.key}
          locationName={card.location.name}
          item={{
            id: card.item.id,
            name: card.item.name,
            quantityOnHand: card.quantityOnHand,
          }}
        />
      </section>

      <section aria-labelledby="riwayat-bahan" className="border-line mt-6 border-t pt-4">
        <h3 id="riwayat-bahan" className="pos-label mb-2">
          {text.history}
        </h3>
        {card.movements.length === 0 ? (
          <p className="text-ink-muted text-sm">{text.noMovements}</p>
        ) : (
          <SupplyLedger movements={card.movements} messages={messages} locale={locale} />
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {card.page > 1 ? (
            <Link
              href={withQuery(cardPath, {
                lokasi,
                page: card.page > 2 ? String(card.page - 1) : undefined,
              })}
              className="btn btn-outline"
            >
              {messages.stock.previous50}
            </Link>
          ) : null}
          {card.page < card.totalPages ? (
            <Link
              href={withQuery(cardPath, { lokasi, page: String(card.page + 1) })}
              className="btn btn-outline"
            >
              {messages.stock.next50}
            </Link>
          ) : null}
          {card.totalPages > 1 ? (
            <p className="text-ink-muted text-sm">
              {formatMessage(messages.common.pageOf, {
                page: card.page,
                total: card.totalPages,
              })}
            </p>
          ) : null}
        </div>
      </section>
    </>
  );
}
