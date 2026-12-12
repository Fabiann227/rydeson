import Link from 'next/link';
import { dateTime, quantity, signedQuantity } from '@/components/format';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { BranchStockView, StockMovement } from '../schema';

/** A stock state as a word; the tone only reinforces it. */
export function StockState({
  stockOnHand,
  isLowStock,
  messages,
}: {
  stockOnHand: number;
  isLowStock: boolean;
  messages: Messages;
}) {
  if (stockOnHand === 0) {
    return <span className="text-stock-out font-bold">{messages.stock.stateOut}</span>;
  }
  return isLowStock ? (
    <span className="text-stock-low font-bold">{messages.stock.stateLow}</span>
  ) : (
    <span className="text-ink-muted">{messages.stock.stateOk}</span>
  );
}

export function stockRowKey(row: { branchId: string; productId: string }): string {
  return `${row.branchId}:${row.productId}`;
}

export function stockCardHref(row: { branchId: string; productId: string }): string {
  return `/monitor-stok/${row.branchId}/${row.productId}`;
}

/**
 * Every tracked product at every branch in scope, the ones needing attention first (FR-26).
 * Each row opens that branch's stock card for that product.
 */
export function StockTable({
  rows,
  selectedKey,
  showBranch,
  messages,
}: {
  rows: BranchStockView[];
  selectedKey: string | null;
  /** True while the scope is every branch, where the place has to be named on every row. */
  showBranch: boolean;
  messages: Messages;
}) {
  const text = messages.stock;
  return (
    <>
      <table className="data-table max-md:hidden">
        <caption className="sr-only">{text.listHeading}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnItem}</th>
            <th scope="col">{text.columnLocation}</th>
            <th scope="col" className="is-number">
              {text.columnStock}
            </th>
            <th scope="col" className="is-number">
              {text.columnThreshold}
            </th>
            <th scope="col">{text.columnState}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={stockRowKey(row)}
              className="row-link"
              aria-current={stockRowKey(row) === selectedKey ? 'true' : undefined}
            >
              <th scope="row">
                <Link href={stockCardHref(row)} className="row-link-target">
                  {row.name}
                </Link>
                <span className="text-ink-muted block font-mono text-sm font-normal">
                  {row.sku}
                </span>
              </th>
              <td>
                {row.branchName}{' '}
                <span className="text-ink-muted font-mono text-sm">({row.branchCode})</span>
              </td>
              <td className="is-number pos-num">{quantity(row.quantityOnHand)}</td>
              <td className="is-number">{quantity(row.lowStockThreshold)}</td>
              <td>
                <StockState
                  stockOnHand={row.quantityOnHand}
                  isLowStock={row.isLowStock}
                  messages={messages}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label={text.listHeading} className="border-line border-t md:hidden">
        {rows.map((row) => (
          <li key={stockRowKey(row)} className="row-link border-line min-h-16 border-b py-2">
            <p className="flex justify-between gap-3">
              <Link href={stockCardHref(row)} className="row-link-target font-semibold">
                {row.name}
              </Link>
              <span className="pos-num whitespace-nowrap">
                {formatMessage(text.stockNamed, { n: quantity(row.quantityOnHand) })}
              </span>
            </p>
            <p className="flex justify-between gap-3 text-sm">
              <span className="text-ink-muted">
                {showBranch ? `${row.branchName} · ` : ''}
                {formatMessage(text.thresholdInline, { n: quantity(row.lowStockThreshold) })}
              </span>
              <StockState
                stockOnHand={row.quantityOnHand}
                isLowStock={row.isLowStock}
                messages={messages}
              />
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

function MovementNote({ movement, messages }: { movement: StockMovement; messages: Messages }) {
  if (movement.saleId && movement.saleNumber) {
    return (
      <Link
        href={`/transaksi/${movement.saleId}`}
        className="pos-link inline-flex min-h-11 items-center px-3 font-mono font-normal underline underline-offset-4"
      >
        {formatMessage(messages.stock.saleReference, { number: movement.saleNumber })}
      </Link>
    );
  }
  return movement.reason ? messages.adjustmentReasons[movement.reason] : null;
}

/**
 * The ledger of one product, newest first, with the balance after each movement (FR-24).
 * Six columns where there is room (own page from 768 px, pane from 1280 px); stacked rows
 * on a phone and in the narrower pane at 1024 px.
 */
export function StockLedger({
  movements,
  messages,
  locale,
}: {
  movements: StockMovement[];
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.stock;
  return (
    <>
      <table className="data-table hidden md:table lg:hidden xl:table">
        <thead>
          <tr>
            <th scope="col">{text.columnTime}</th>
            <th scope="col">{text.columnType}</th>
            <th scope="col">{text.columnNote}</th>
            <th scope="col" className="is-number">
              {text.columnQuantity}
            </th>
            <th scope="col" className="is-number">
              {text.columnBalance}
            </th>
            <th scope="col">{text.columnBy}</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((movement) => (
            <tr key={movement.id}>
              <td className="pos-num font-normal">{dateTime(movement.createdAt, locale)}</td>
              <td>{messages.stockMovementTypes[movement.type]}</td>
              <td>
                <MovementNote movement={movement} messages={messages} />
              </td>
              <td className="is-number pos-num">{signedQuantity(movement.quantityDelta)}</td>
              <td className="is-number pos-num">{quantity(movement.balanceAfter)}</td>
              <td>{messages.roles[movement.user.role]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="border-line border-t md:hidden lg:block xl:hidden">
        {movements.map((movement) => (
          <li key={movement.id} className="border-line border-b py-2">
            <p className="flex justify-between gap-3">
              <span className="font-semibold">{messages.stockMovementTypes[movement.type]}</span>
              <span className="pos-num">{signedQuantity(movement.quantityDelta)}</span>
            </p>
            <p className="flex flex-wrap justify-between gap-x-3 text-sm">
              <span className="text-ink-muted">
                {dateTime(movement.createdAt, locale)}
                {movement.saleId || movement.reason ? ' · ' : ''}
                <MovementNote movement={movement} messages={messages} />
                {' · '}
                {messages.roles[movement.user.role]}
              </span>
              <span className="pos-num whitespace-nowrap">
                {formatMessage(text.balanceInline, { n: quantity(movement.balanceAfter) })}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
