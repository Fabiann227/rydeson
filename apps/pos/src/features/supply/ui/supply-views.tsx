import Link from 'next/link';
import { dateTime, quantity, signedQuantity } from '@/components/format';
import type { Locale } from '@/domain/format';
import { CENTRAL_LOCATION } from '@/domain/supply';
import { formatMessage, type Messages } from '@/messages';
import { distributionReference, type SupplyBalanceView, type SupplyMovement } from '../schema';

/** A supply balance's state as a word; the tone only reinforces it (plan §15). */
export function SupplyState({
  quantityOnHand,
  isLowStock,
  messages,
}: {
  quantityOnHand: number;
  isLowStock: boolean;
  messages: Messages;
}) {
  if (quantityOnHand === 0) {
    return <span className="text-stock-out font-bold">{messages.stock.stateOut}</span>;
  }
  return isLowStock ? (
    <span className="text-stock-low font-bold">{messages.stock.stateLow}</span>
  ) : (
    <span className="text-ink-muted">{messages.stock.stateOk}</span>
  );
}

export function supplyRowKey(row: { stockLocation: string; supplyItemId: string }): string {
  return `${row.stockLocation}:${row.supplyItemId}`;
}

/**
 * The stock card of one (location, item) pair. The route keeps the architecture's
 * `/monitor-stok/pusat/[supplyItemId]` and names a branch in `?lokasi=`, because the central
 * store is a location and not a branch id (ADR 0008).
 */
export function supplyCardHref(row: { stockLocation: string; supplyItemId: string }): string {
  const base = `/monitor-stok/pusat/${row.supplyItemId}`;
  return row.stockLocation === CENTRAL_LOCATION ? base : `${base}?lokasi=${row.stockLocation}`;
}

/** Every supply balance in scope, the ones needing attention first (FR-26). */
export function SupplyTable({
  rows,
  selectedKey,
  messages,
}: {
  rows: SupplyBalanceView[];
  selectedKey: string | null;
  messages: Messages;
}) {
  const text = messages.supplyStock;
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
              key={supplyRowKey(row)}
              className="row-link"
              aria-current={supplyRowKey(row) === selectedKey ? 'true' : undefined}
            >
              <th scope="row">
                <Link href={supplyCardHref(row)} className="row-link-target">
                  {row.name}
                </Link>
                <span className="text-ink-muted block text-sm font-normal">
                  {messages.supplyUnits[row.unit]}
                </span>
              </th>
              <td>
                {row.locationName}
                {row.branchCode === null ? null : (
                  <span className="text-ink-muted font-mono text-sm"> ({row.branchCode})</span>
                )}
              </td>
              <td className="is-number pos-num">{quantity(row.quantityOnHand)}</td>
              <td className="is-number">{quantity(row.lowStockThreshold)}</td>
              <td>
                <SupplyState
                  quantityOnHand={row.quantityOnHand}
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
          <li key={supplyRowKey(row)} className="row-link border-line min-h-16 border-b py-2">
            <p className="flex justify-between gap-3">
              <Link href={supplyCardHref(row)} className="row-link-target font-semibold">
                {row.name}
              </Link>
              <span className="pos-num whitespace-nowrap">
                {formatMessage(text.stockNamed, { n: quantity(row.quantityOnHand) })}
              </span>
            </p>
            <p className="flex justify-between gap-3 text-sm">
              <span className="text-ink-muted">
                {row.locationName} · {messages.supplyUnits[row.unit]} ·{' '}
                {formatMessage(text.thresholdInline, { n: quantity(row.lowStockThreshold) })}
              </span>
              <SupplyState
                quantityOnHand={row.quantityOnHand}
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

function MovementNote({ movement, messages }: { movement: SupplyMovement; messages: Messages }) {
  if (movement.distributionId) {
    return (
      <Link
        href={`/distribusi/${movement.distributionId}`}
        className="pos-link inline-flex min-h-11 items-center px-3 font-mono font-normal underline underline-offset-4"
      >
        {formatMessage(messages.supplyStock.distributionReference, {
          reference: distributionReference(movement.distributionId),
        })}
      </Link>
    );
  }
  return movement.reason ? messages.adjustmentReasons[movement.reason] : null;
}

/** One location's ledger for one item, newest first, with its running balance (FR-24). */
export function SupplyLedger({
  movements,
  messages,
  locale,
}: {
  movements: SupplyMovement[];
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.supplyStock;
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
              <td>{messages.supplyMovementTypes[movement.type]}</td>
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
              <span className="font-semibold">{messages.supplyMovementTypes[movement.type]}</span>
              <span className="pos-num">{signedQuantity(movement.quantityDelta)}</span>
            </p>
            <p className="flex flex-wrap justify-between gap-x-3 text-sm">
              <span className="text-ink-muted">
                {dateTime(movement.createdAt, locale)}
                {movement.distributionId || movement.reason ? ' · ' : ''}
                <MovementNote movement={movement} messages={messages} />
                {' · '}
                {messages.roles[movement.user.role]}
              </span>
              <span className="pos-num whitespace-nowrap">
                {formatMessage(messages.stock.balanceInline, {
                  n: quantity(movement.balanceAfter),
                })}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
