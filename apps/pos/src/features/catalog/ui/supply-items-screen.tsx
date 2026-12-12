import Link from 'next/link';
import { EmptyState, ResultLine, StatusText, SubNav } from '@/components/data-views';
import { money, quantity } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { formatMessage, type Messages } from '@/messages';
import type { SupplyItem, SupplyItemList } from '../schema';
import { SupplyItemForm } from './supply-item-form';

/** One balance of the selected item, passed in by the page from `features/supply`. */
export type LocationBalance = { key: string; name: string; quantityOnHand: number };

const subNav = (messages: Messages, current: 'items') => (
  <SubNav
    label={messages.products.views}
    views={[
      { href: '/produk', label: messages.products.viewList, current: false },
      {
        href: '/produk?tampilan=kategori',
        label: messages.products.viewCategories,
        current: false,
      },
      { href: '/bahan', label: messages.stock.viewSupplies, current: current === 'items' },
    ]}
  />
);

/**
 * Bahan & kemasan (04-ui-plan.md 13.14): the list with each item's unit, cost, central
 * balance and threshold, and the add form. Owner only — the cost column is why (§8.4).
 */
export function SupplyItemsScreen({
  list,
  centralQuantities,
  messages,
}: {
  list: SupplyItemList;
  /** Item id → central balance, read by the page from `features/supply`. */
  centralQuantities: Record<string, number>;
  messages: Messages;
}) {
  const text = messages.supplyItems;
  return (
    <OfficePage
      heading={text.title}
      note={text.intro}
      subNav={subNav(messages, 'items')}
      action={
        <Link href="/bahan/baru" className="btn btn-primary">
          {text.add}
        </Link>
      }
    >
      {list.items.length === 0 ? (
        <EmptyState message={text.empty} />
      ) : (
        <>
          <ResultLine>{formatMessage(text.count, { n: list.items.length })}</ResultLine>
          <table className="data-table max-md:hidden">
            <caption className="sr-only">{text.listHeading}</caption>
            <thead>
              <tr>
                <th scope="col">{text.columnName}</th>
                <th scope="col">{text.columnUnit}</th>
                <th scope="col" className="is-number">
                  {text.columnCost}
                </th>
                <th scope="col" className="is-number">
                  {text.columnCentral}
                </th>
                <th scope="col" className="is-number">
                  {text.columnThreshold}
                </th>
                <th scope="col">{text.columnStatus}</th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((item) => (
                <tr key={item.id} className="row-link">
                  <th scope="row">
                    <Link href={`/bahan/${item.id}`} className="row-link-target">
                      {item.name}
                    </Link>
                  </th>
                  <td>{messages.supplyUnits[item.unit]}</td>
                  <td className="is-number pos-num">{money(item.costPerUnitAmount)}</td>
                  <td className="is-number pos-num">{quantity(centralQuantities[item.id] ?? 0)}</td>
                  <td className="is-number pos-num">{quantity(item.lowStockThreshold)}</td>
                  <td>
                    <StatusText
                      word={item.isActive ? messages.products.active : messages.products.inactive}
                      tone={item.isActive ? 'normal' : 'muted'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul aria-label={text.listHeading} className="border-line border-t md:hidden">
            {list.items.map((item) => (
              <li key={item.id} className="row-link border-line min-h-16 border-b py-2">
                <p className="flex justify-between gap-3">
                  <Link href={`/bahan/${item.id}`} className="row-link-target font-semibold">
                    {item.name}
                  </Link>
                  <span className="pos-num whitespace-nowrap">{money(item.costPerUnitAmount)}</span>
                </p>
                <p className="text-ink-muted flex justify-between gap-3 text-sm">
                  <span>
                    {messages.supplyUnits[item.unit]} · {text.columnCentral}{' '}
                    {quantity(centralQuantities[item.id] ?? 0)}
                  </span>
                  <StatusText
                    word={item.isActive ? messages.products.active : messages.products.inactive}
                    tone={item.isActive ? 'normal' : 'muted'}
                  />
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </OfficePage>
  );
}

/** The add and edit screens: one form, and for an existing item its balances (plan 13.14). */
export function SupplyItemScreen({
  item,
  balances,
  justSaved = false,
  messages,
}: {
  item: SupplyItem | null;
  balances: LocationBalance[];
  /** True right after this item was created (`?disimpan=1`), as the product form does. */
  justSaved?: boolean;
  messages: Messages;
}) {
  const text = messages.supplyItems;
  return (
    <OfficePage
      heading={item ? text.editHeading : text.addHeading}
      note={text.intro}
      subNav={subNav(messages, 'items')}
      action={
        <Link href="/bahan" className="pos-link inline-flex min-h-11 items-center">
          {text.backToList}
        </Link>
      }
    >
      <SupplyItemForm item={item} justSaved={justSaved} />

      {item ? (
        <>
          <p className="text-ink-muted mt-6 text-sm">
            {item.recipeCount > 0
              ? formatMessage(text.usedInRecipes, { n: item.recipeCount })
              : text.usedInNoRecipe}
          </p>
          <section aria-labelledby="saldo-bahan" className="mt-4">
            <h2 id="saldo-bahan" className="pos-label mb-2">
              {text.balancesHeading}
            </h2>
            <ul className="border-line max-w-md border-t">
              {balances.map((balance) => (
                <li
                  key={balance.key}
                  className="border-line flex min-h-11 items-center justify-between gap-3 border-b py-2"
                >
                  <span>{balance.name}</span>
                  <span className="pos-num">{quantity(balance.quantityOnHand)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3">
              <Link
                href={`/monitor-stok/pusat/${item.id}`}
                className="pos-link inline-flex min-h-11 items-center"
              >
                {text.openCard}
              </Link>
            </p>
          </section>
        </>
      ) : null}
    </OfficePage>
  );
}
