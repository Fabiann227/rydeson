'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { money, negativeMoney, quantity } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import type { Cart, CartLine } from '@/domain/cart';
import { lineTotal, type SaleTotals } from '@/domain/sale';
import { formatMessage } from '@/messages';

export type LineLimit = { productId: string; kind: 'stock' | 'maximum'; available: number };

export const decreaseButtonId = (productId: string) => `kasir-kurangi-${productId}`;
export const DISCOUNT_CONTROL_ID = 'kasir-diskon';
export const PROMO_CONTROL_ID = 'kasir-promo-tombol';

/** Decrease / quantity / increase: three adjoining 48 px controls. */
function QtyStepper({
  line,
  maximum,
  onQuantity,
  onRemove,
}: {
  line: CartLine;
  maximum: number;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const text = useMessages().checkout;
  // What is being typed; `null` shows the stored quantity.
  const [draft, setDraft] = useState<string | null>(null);
  const atMaximum = line.quantity >= maximum;

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      setDraft(null);
      const next = line.quantity + (event.key === 'ArrowUp' ? 1 : -1);
      if (next >= 1) {
        onQuantity(next);
      }
    }
  }

  function handleChange(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, 2);
    setDraft(digits);
    const typed = Number(digits);
    if (digits !== '' && typed >= 1) {
      onQuantity(typed);
    }
  }

  const partClass = 'size-12 shrink-0 text-xl font-bold';
  return (
    <div className="border-control focus-inset rounded-control flex shrink-0 overflow-hidden border">
      <button
        type="button"
        id={decreaseButtonId(line.productId)}
        className={`${partClass} active:bg-tap`}
        aria-label={formatMessage(line.quantity === 1 ? text.removeLine : text.decrease, {
          name: line.name,
        })}
        onClick={() => (line.quantity === 1 ? onRemove() : onQuantity(line.quantity - 1))}
      >
        <span aria-hidden="true">{line.quantity === 1 ? '×' : '−'}</span>
      </button>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={formatMessage(text.quantityOf, { name: line.name })}
        className="pos-num border-control h-12 w-12 border-x text-center"
        value={draft ?? String(line.quantity)}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={() => setDraft(null)}
        onFocus={(event) => event.target.select()}
        onKeyDown={handleKey}
      />
      <button
        type="button"
        className={`${partClass} active:bg-tap aria-disabled:text-ink-muted aria-disabled:bg-surface-muted aria-disabled:cursor-not-allowed`}
        aria-label={formatMessage(text.increase, { name: line.name })}
        aria-disabled={atMaximum || undefined}
        onClick={() => onQuantity(line.quantity + 1)}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}

/** One order row. Two rows below 1024 px, one row from there. */
function OrderLine({
  line,
  editable,
  maximum,
  limit,
  flaggedAvailable,
  innerRef,
  onQuantity,
  onRemove,
}: {
  line: CartLine;
  editable: boolean;
  maximum: number;
  limit: LineLimit | null;
  /** Set after the server refused the sale for lack of stock (flow 7a). */
  flaggedAvailable: number | null;
  /** Registers the row so the slip can bring the line just touched into view. */
  innerRef: (element: HTMLLIElement | null) => void;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const text = useMessages().checkout;
  const total = money(lineTotal(line.unitPriceAmount, line.quantity));
  return (
    <li
      ref={innerRef}
      className={`border-line border-t px-4 py-1.5 ${
        flaggedAvailable !== null ? 'border-l-danger border-l-4' : ''
      }`}
    >
      <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 lg:flex-nowrap">
        <p className="min-w-0 flex-1 basis-1/2 lg:basis-0">
          <span className="line-clamp-2 leading-5 font-semibold">{line.name}</span>
          <span className="text-ink-muted block text-sm font-normal max-lg:hidden">
            {money(line.unitPriceAmount)}
          </span>
        </p>
        <p className="pos-num min-w-20 text-right lg:order-last">{total}</p>
        <p className="text-ink-muted min-w-0 flex-1 basis-1/3 text-sm lg:hidden">
          {money(line.unitPriceAmount)}
        </p>
        {editable ? (
          <QtyStepper line={line} maximum={maximum} onQuantity={onQuantity} onRemove={onRemove} />
        ) : (
          <p className="pos-num text-ink-muted shrink-0">
            {formatMessage(text.readOnlyQuantity, { qty: quantity(line.quantity) })}
          </p>
        )}
      </div>
      {limit ? (
        <p className="text-stock-low mt-1 text-sm font-bold">
          {limit.kind === 'stock'
            ? formatMessage(text.stockOnly, { n: quantity(limit.available) })
            : text.maxPerProduct}
        </p>
      ) : null}
      {flaggedAvailable !== null ? (
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-danger text-sm font-bold">
            {flaggedAvailable > 0
              ? formatMessage(text.stockAvailable, { n: quantity(flaggedAvailable) })
              : text.stockGone}
          </p>
          {flaggedAvailable > 0 ? (
            <button
              type="button"
              className="btn btn-outline btn-lg"
              onClick={() => onQuantity(flaggedAvailable)}
            >
              {formatMessage(text.makeQuantity, { n: quantity(flaggedAvailable) })}
            </button>
          ) : (
            <button type="button" className="btn btn-outline btn-lg" onClick={onRemove}>
              {text.removeFromOrder}
            </button>
          )}
        </div>
      ) : null}
    </li>
  );
}

/**
 * The slip: the order as it is being written. Header, lines that scroll between header
 * and summary, then the summary. The navy block sits under it and is rendered by the screen.
 */
export function Slip({
  cart,
  totals,
  editable,
  maximumFor,
  limit,
  flags,
  promoName,
  hasPromoToday,
  top,
  header,
  onQuantity,
  onRemove,
  onOpenDiscount,
  onRemoveDiscount,
  onOpenPromo,
  onRemovePromo,
}: {
  cart: Cart;
  totals: SaleTotals;
  editable: boolean;
  maximumFor: (productId: string) => number;
  limit: LineLimit | null;
  /** Product id → stock available, for lines the server refused. */
  flags: Readonly<Record<string, number>>;
  /** The name of the claimed promo, or `null` when none is applied (FR-7). */
  promoName: string | null;
  /** False when no promo runs at this branch today: "Pakai promo" then says why (FR-56). */
  hasPromoToday: boolean;
  /** Messages above the lines: alerts, the restored and cleared notices. */
  top: ReactNode;
  header: ReactNode;
  onQuantity: (line: CartLine, quantity: number) => void;
  onRemove: (line: CartLine) => void;
  onOpenDiscount: () => void;
  onRemoveDiscount: () => void;
  onOpenPromo: () => void;
  onRemovePromo: () => void;
}) {
  const messages = useMessages();
  const text = messages.checkout;
  const isEmpty = cart.lines.length === 0;
  const rows = useRef(new Map<string, HTMLLIElement>());
  const quantities = useRef<Map<string, number> | null>(null);

  /*
   * Only three one-row lines fit beside the board at 1024 x 768 (measured; §13.2.12 expected
   * four), and lines are appended, so without this the line a cashier just added is below the
   * fold and the tap looks as though it did nothing. `block: 'nearest'` scrolls the slip only
   * when the line is actually out of view, and not at all on first render, where the top of a
   * restored order is the right place to be.
   */
  useEffect(() => {
    const current = new Map(cart.lines.map((line) => [line.productId, line.quantity]));
    const before = quantities.current;
    quantities.current = current;
    if (before === null) {
      return;
    }
    let touched: string | null = null;
    for (const [productId, count] of current) {
      const previous = before.get(productId);
      if (previous === undefined || count > previous) {
        touched = productId;
      }
    }
    if (touched !== null) {
      rows.current.get(touched)?.scrollIntoView({ block: 'nearest' });
    }
  }, [cart.lines]);

  return (
    <>
      {header}
      <div className="min-h-0 flex-1 md:overflow-y-auto">
        {top}
        {isEmpty ? (
          <p className="text-ink-muted px-4 py-4 text-sm">
            <span className="max-md:hidden">{text.emptyOrder}</span>
            <span className="md:hidden">{text.emptyOrderPhone}</span>
          </p>
        ) : (
          <ul aria-label={text.order}>
            {cart.lines.map((line) => (
              <OrderLine
                key={line.productId}
                line={line}
                editable={editable}
                maximum={maximumFor(line.productId)}
                limit={limit?.productId === line.productId ? limit : null}
                flaggedAvailable={
                  line.productId in flags && line.quantity > flags[line.productId]
                    ? flags[line.productId]
                    : null
                }
                innerRef={(element) => {
                  if (element === null) {
                    rows.current.delete(line.productId);
                  } else {
                    rows.current.set(line.productId, element);
                  }
                }}
                onQuantity={(next) => onQuantity(line, next)}
                onRemove={() => onRemove(line)}
              />
            ))}
          </ul>
        )}
      </div>

      <dl className="shrink-0 space-y-1 px-4 pt-2 pb-1 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt>{text.subtotal}</dt>
          <dd className="pos-num">{money(totals.subtotalAmount)}</dd>
        </div>
        {cart.discount ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <dt>
              {cart.discount.type === 'percent'
                ? formatMessage(text.discountPercent, { percent: cart.discount.value })
                : text.discount}
            </dt>
            <dd className="flex items-center gap-1">
              {editable ? (
                <>
                  <button
                    type="button"
                    id={DISCOUNT_CONTROL_ID}
                    className="btn btn-text btn-lg"
                    aria-label={text.changeDiscount}
                    onClick={onOpenDiscount}
                  >
                    {messages.common.edit}
                  </button>
                  <button
                    type="button"
                    className="btn btn-text btn-lg"
                    aria-label={text.removeDiscount}
                    onClick={onRemoveDiscount}
                  >
                    {messages.common.delete}
                  </button>
                </>
              ) : null}
              <span className="pos-num">{negativeMoney(totals.discountAmount)}</span>
            </dd>
          </div>
        ) : null}
        {cart.promoId !== null && promoName !== null ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <dt>{formatMessage(text.promoLabel, { name: promoName })}</dt>
            <dd className="flex items-center gap-1">
              {editable ? (
                <>
                  <button
                    type="button"
                    id={PROMO_CONTROL_ID}
                    className="btn btn-text btn-lg"
                    aria-label={text.changePromo}
                    onClick={onOpenPromo}
                  >
                    {messages.common.edit}
                  </button>
                  <button
                    type="button"
                    className="btn btn-text btn-lg"
                    aria-label={text.removePromo}
                    onClick={onRemovePromo}
                  >
                    {messages.common.delete}
                  </button>
                </>
              ) : null}
              <span className="pos-num">{negativeMoney(totals.promoDiscountAmount)}</span>
            </dd>
          </div>
        ) : null}
        {totals.taxRatePercent !== null ? (
          <div className="flex items-center justify-between gap-4">
            <dt>{formatMessage(text.tax, { percent: totals.taxRatePercent })}</dt>
            <dd className="pos-num">{money(totals.taxAmount)}</dd>
          </div>
        ) : null}
        {/* FR-7: the one reduction slot. Empty, it offers both; filled, neither (plan 13.2.3). */}
        {editable && !cart.discount && cart.promoId === null ? (
          <div className="grid gap-2 pt-1 sm:grid-cols-2">
            <div>
              <dt className="sr-only">{text.discount}</dt>
              <dd>
                <button
                  type="button"
                  id={DISCOUNT_CONTROL_ID}
                  className="btn-dashed"
                  aria-disabled={isEmpty || undefined}
                  onClick={() => (isEmpty ? undefined : onOpenDiscount())}
                >
                  {text.addDiscount}
                  <kbd className="text-ink-subtle fine:inline hidden font-sans text-xs">F4</kbd>
                </button>
              </dd>
            </div>
            <div>
              <dt className="sr-only">{text.usePromo}</dt>
              <dd>
                <button
                  type="button"
                  id={PROMO_CONTROL_ID}
                  className="btn-dashed"
                  aria-disabled={isEmpty || !hasPromoToday || undefined}
                  aria-describedby={hasPromoToday ? undefined : 'kasir-tanpa-promo'}
                  onClick={() => (isEmpty || !hasPromoToday ? undefined : onOpenPromo())}
                >
                  {text.usePromo}
                  <kbd className="text-ink-subtle fine:inline hidden font-sans text-xs">F6</kbd>
                </button>
              </dd>
            </div>
            {hasPromoToday ? null : (
              <p id="kasir-tanpa-promo" className="text-ink-muted text-sm sm:col-span-2">
                {text.noPromoToday}
              </p>
            )}
          </div>
        ) : null}
      </dl>
    </>
  );
}
