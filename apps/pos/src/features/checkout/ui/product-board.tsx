'use client';

import { useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { useMessages } from '@/components/locale-provider';
import { formatMessage } from '@/messages';
import type { CatalogResponse } from '../schema';
import { ProductTile, searchProducts, type Product } from './product-tile';

type Category = CatalogResponse['categories'][number];

export const SEARCH_INPUT_ID = 'kasir-cari';
export { searchProducts };

/**
 * Moves focus between cells with the arrow keys. The board is one tab stop; rows are found
 * from the rendered positions because the number of columns follows the pane width.
 */
function moveFocus(event: KeyboardEvent<HTMLDivElement>): number | null {
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
  if (!keys.includes(event.key)) {
    return null;
  }
  const cells = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-cell]'));
  const from = cells.indexOf(document.activeElement as HTMLElement);
  if (from < 0) {
    return null;
  }
  event.preventDefault();
  const columns = cells.filter((cell) => cell.offsetTop === cells[0].offsetTop).length;
  const target = {
    ArrowLeft: from - 1,
    ArrowRight: from + 1,
    ArrowUp: from - columns,
    ArrowDown: from + columns,
    Home: 0,
    End: cells.length - 1,
  }[event.key] as number;
  if (target < 0 || target >= cells.length) {
    return null;
  }
  cells[target].focus();
  return target;
}

/**
 * Search, the one-of-many category filter and the board of product tiles (04-ui-plan.md,
 * 13.2.4): a tall white search pill, a rail of large rounded category buttons — down the
 * left from 1152 px, a scrolling row below that — and the tiles floating on the ground.
 */
export function ProductBoard({
  catalog,
  quantities,
  query,
  onQuery,
  categoryId,
  onCategory,
  flashingId,
  onAdd,
  onAddFirstMatch,
  searchRef,
  note,
  emptyAction,
}: {
  catalog: CatalogResponse;
  /** Quantity in the order per product id. */
  quantities: ReadonlyMap<string, number>;
  query: string;
  onQuery: (query: string) => void;
  categoryId: string | null;
  onCategory: (categoryId: string | null) => void;
  flashingId: string | null;
  onAdd: (product: Product) => void;
  onAddFirstMatch: (product: Product | undefined) => void;
  searchRef: Ref<HTMLInputElement>;
  /** A refusal that concerns the board, such as the 50-line limit. */
  note: string | null;
  /** What the role can do when there is no active product at all. */
  emptyAction: ReactNode;
}) {
  const messages = useMessages();
  const text = messages.checkout;
  const [focusIndex, setFocusIndex] = useState(0);

  const trimmed = query.trim();
  const searching = trimmed.length >= 2;
  const visible = searching
    ? searchProducts(catalog.products, trimmed)
    : catalog.products.filter(
        (product) => categoryId === null || product.categoryId === categoryId,
      );
  const usedCategoryIds = new Set(catalog.products.map((product) => product.categoryId));
  const categories: Category[] = catalog.categories.filter((category) =>
    usedCategoryIds.has(category.id),
  );
  const tabStop = Math.min(focusIndex, Math.max(0, visible.length - 1));

  function handleSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (searching) {
        onAddFirstMatch(visible[0]);
      }
    } else if (event.key === 'Escape' && query !== '') {
      event.preventDefault();
      event.stopPropagation();
      onQuery('');
    }
  }

  const categoryClass = 'pos-rail-item focus-inset min-h-12';

  return (
    <div className="kasir-pane">
      <div className="kasir-find-wrap">
        <div className="kasir-find">
          <div className="border-control bg-surface focus-inset rounded-group shadow-lift flex items-stretch border">
            <input
              ref={searchRef}
              id={SEARCH_INPUT_ID}
              type="search"
              aria-label={text.searchLabel}
              aria-describedby={trimmed.length === 1 ? 'kasir-cari-bantuan' : undefined}
              placeholder={text.searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              className="h-14 min-w-0 flex-1 bg-transparent px-5"
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              onKeyDown={handleSearchKey}
            />
            {query === '' ? (
              <kbd className="text-ink-muted bg-ground md:fine:block my-3 mr-3 hidden self-center rounded-lg px-2 py-1 font-sans text-xs font-bold">
                F2
              </kbd>
            ) : (
              <button
                type="button"
                className="text-accent min-h-12 min-w-12 px-4 text-sm font-bold underline underline-offset-4"
                onClick={() => onQuery('')}
              >
                {text.clearSearch}
              </button>
            )}
          </div>
          {trimmed.length === 1 ? (
            <p id="kasir-cari-bantuan" className="text-ink-muted mt-1 text-sm">
              {text.searchMinimum}
            </p>
          ) : null}
          {note ? (
            <p role="alert" className="notice notice-warning mt-2">
              {note}
            </p>
          ) : null}
        </div>
        <div role="group" aria-label={text.categoryFilter} className="kasir-rail focus-inset">
          <button
            type="button"
            aria-pressed={!searching && categoryId === null}
            className={categoryClass}
            onClick={() => onCategory(null)}
          >
            {text.allCategories}
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              aria-pressed={!searching && categoryId === category.id}
              className={categoryClass}
              onClick={() => onCategory(category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      <div className="kasir-scroll">
        {catalog.products.length === 0 ? (
          <div className="pos-card mx-4 p-4">
            <p>{text.noActiveProducts}</p>
            <div className="mt-2">{emptyAction}</div>
          </div>
        ) : visible.length === 0 ? (
          <div className="pos-card mx-4 p-4">
            <p>{formatMessage(text.noMatch, { query: trimmed })}</p>
            <button
              type="button"
              className="btn btn-outline btn-lg mt-3"
              onClick={() => onQuery('')}
            >
              {text.clearSearch}
            </button>
          </div>
        ) : (
          <div
            role="group"
            aria-label={text.boardLabel}
            className="kasir-board focus-inset"
            onKeyDown={(event) => {
              const moved = moveFocus(event);
              if (moved !== null) {
                setFocusIndex(moved);
              }
            }}
          >
            {visible.map((product, index) => (
              <ProductTile
                key={product.id}
                product={product}
                inOrder={quantities.get(product.id) ?? 0}
                flashing={flashingId === product.id}
                tabbable={index === tabStop}
                onActivate={() => onAdd(product)}
                onFocus={() => setFocusIndex(index)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
