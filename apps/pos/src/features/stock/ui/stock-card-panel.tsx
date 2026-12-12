import Link from 'next/link';
import { quantity } from '@/components/format';
import { withQuery } from '@/components/range-picker';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { StockCard } from '../schema';
import { StockEntryForm } from './stock-entry-form';
import { StockLedger, StockState } from './stock-views';

/**
 * One balance explained and changed (04-ui-plan.md, 13.16): the figure at display size with
 * its state in words, the entry form — whose live preview states the result, so no
 * confirmation step is needed — and the movement ledger with its running balance.
 */
export function StockCardPanel({
  card,
  messages,
  locale,
}: {
  card: StockCard;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.stock;
  const cardPath = `/monitor-stok/${card.branch.id}/${card.product.id}`;

  return (
    <>
      <p className="mb-3 lg:hidden">
        <Link href="/monitor-stok" className="pos-link inline-flex min-h-11 items-center">
          {text.backToList}
        </Link>
      </p>
      <h2 id="kartu-judul" className="text-xl font-semibold">
        {formatMessage(text.cardTitle, { item: card.product.name, place: card.branch.name })}
      </h2>
      <p className="text-ink-muted font-mono text-sm">{card.product.sku}</p>

      <p className="pos-label mt-4">{text.current}</p>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="pos-num text-4xl">{quantity(card.quantityOnHand)}</span>
        <StockState
          stockOnHand={card.quantityOnHand}
          isLowStock={card.isLowStock}
          messages={messages}
        />
      </p>
      <p className="text-ink-muted text-sm">
        {formatMessage(text.thresholdLine, { n: quantity(card.lowStockThreshold) })}
      </p>

      <section aria-labelledby="catat-judul" className="border-line mt-6 border-t pt-4">
        <h3 id="catat-judul" className="pos-label mb-3">
          {text.entryHeading}
        </h3>
        <StockEntryForm
          key={`${card.branch.id}:${card.product.id}`}
          branchId={card.branch.id}
          product={{
            id: card.product.id,
            name: card.product.name,
            quantityOnHand: card.quantityOnHand,
          }}
        />
      </section>

      <section aria-labelledby="riwayat-judul" className="border-line mt-6 border-t pt-4">
        <h3 id="riwayat-judul" className="pos-label mb-2">
          {text.history}
        </h3>
        {card.movements.length === 0 ? (
          <p className="text-ink-muted text-sm">{text.noMovements}</p>
        ) : (
          <StockLedger movements={card.movements} messages={messages} locale={locale} />
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {card.page > 1 ? (
            <Link
              href={withQuery(cardPath, {
                page: card.page > 2 ? String(card.page - 1) : undefined,
              })}
              className="btn btn-outline"
            >
              {text.previous50}
            </Link>
          ) : null}
          {card.page < card.totalPages ? (
            <Link
              href={withQuery(cardPath, { page: String(card.page + 1) })}
              className="btn btn-outline"
            >
              {text.next50}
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
