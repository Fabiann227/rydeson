'use client';

import { ProductPhoto } from '@/components/product-photo';
import { money, quantity } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { isLowStock } from '@/domain/stock';
import { formatMessage, type Messages } from '@/messages';
import type { CatalogResponse } from '../schema';

export type Product = CatalogResponse['products'][number];

/** FR-4: a case-insensitive match on name or SKU, from two characters. */
export function searchProducts(products: Product[], query: string): Product[] {
  const needle = query.trim().toLowerCase();
  return products.filter(
    (product) =>
      product.name.toLowerCase().includes(needle) || product.sku.toLowerCase().includes(needle),
  );
}

/**
 * The stock wording (04-ui-plan.md, 13.2.4). The three words are required: they are what
 * carries the stock state for anyone who cannot see the colour difference. The checkout
 * catalogue has no threshold of its own, so "Sisa" uses the one the domain applies — a
 * balance at or below the low-stock default is the state worth saying out loud.
 */
const LOW_STOCK_HINT = 5;

function stockWords(stockOnHand: number, text: Messages['checkout']) {
  if (stockOnHand === 0) {
    return { word: text.stockOut, spoken: text.cellStockOut, tone: 'text-stock-out font-bold' };
  }
  if (isLowStock(stockOnHand, LOW_STOCK_HINT)) {
    return {
      word: formatMessage(text.stockLeft, { n: quantity(stockOnHand) }),
      spoken: formatMessage(text.cellStockLeft, { n: quantity(stockOnHand) }),
      tone: 'text-stock-low font-bold',
    };
  }
  return {
    word: formatMessage(text.stock, { n: quantity(stockOnHand) }),
    spoken: formatMessage(text.cellStock, { n: quantity(stockOnHand) }),
    tone: 'text-ink-muted',
  };
}

function accessibleName(product: Product, inOrder: number, messages: Messages): string {
  const text = messages.checkout;
  let name = formatMessage(text.cellName, {
    name: product.name,
    price: money(product.priceAmount),
  });
  if (product.stockOnHand !== null) {
    name += stockWords(product.stockOnHand, text).spoken;
  }
  if (inOrder > 0) {
    name += formatMessage(text.cellInOrder, { qty: inOrder });
  }
  return name;
}

/**
 * One product tile, drawn as the foundation's cashier draws it (MiniCashier): the photograph
 * edge to edge across the top, then the name, the price and the stock wording on the panel.
 * One anatomy at every width — two to a phone row, as many as fit beside the tray above that.
 *
 * It scales down 3% while pressed. A tile in the order carries a cyan ring and the count in
 * its top-left corner; the tap itself is confirmed for 120 ms by a ring in the text colour, so
 * the two states never read alike.
 */
export function ProductTile({
  product,
  inOrder,
  flashing,
  tabbable,
  onActivate,
  onFocus,
}: {
  product: Product;
  inOrder: number;
  flashing: boolean;
  tabbable: boolean;
  onActivate: () => void;
  onFocus: () => void;
}) {
  const messages = useMessages();
  const text = messages.checkout;
  const soldOut = product.stockOnHand === 0;
  const stock = product.stockOnHand === null ? null : stockWords(product.stockOnHand, text);

  return (
    <button
      type="button"
      data-cell
      tabIndex={tabbable ? 0 : -1}
      aria-disabled={soldOut || undefined}
      aria-label={accessibleName(product, inOrder, messages)}
      onClick={onActivate}
      onFocus={onFocus}
      className={`pos-tile pos-press relative flex flex-col text-left ${
        soldOut
          ? 'pos-tile-off text-ink-muted cursor-not-allowed'
          : flashing
            ? 'pos-tile-flash'
            : inOrder > 0
              ? 'pos-tile-in'
              : ''
      }`}
    >
      <ProductPhoto sku={product.sku} size="sm" dense className="pos-tile-photo shrink-0" />
      <span className="flex flex-1 flex-col px-3 pt-2 pb-3">
        <span className="line-clamp-2 leading-5 font-semibold">{product.name}</span>
        <span className="mt-auto flex flex-col pt-1">
          <span className="pos-num text-sm whitespace-nowrap">{money(product.priceAmount)}</span>
          {stock ? (
            <span className={`text-sm whitespace-nowrap ${stock.tone}`}>{stock.word}</span>
          ) : null}
        </span>
      </span>
      {inOrder > 0 ? (
        <span className="pos-count-badge text-sm">
          {formatMessage(text.inOrderTag, { qty: inOrder })}
        </span>
      ) : null}
    </button>
  );
}
