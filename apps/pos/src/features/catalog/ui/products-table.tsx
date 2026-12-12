import Link from 'next/link';
import { margin, money, quantity } from '@/components/format';
import { ProductPhoto } from '@/components/product-photo';
import { grossProfit, marginTenths } from '@/domain/cost';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { Product } from '../schema';

function StockCell({ product, messages }: { product: Product; messages: Messages }) {
  const text = messages.products;
  if (product.stockTotal === null || product.lowStockThreshold === null) {
    return <span className="text-ink-subtle">{text.untracked}</span>;
  }
  if (product.stockTotal === 0) {
    return <span className="text-stock-out font-bold">{text.stockOut}</span>;
  }
  return product.stockTotal <= product.lowStockThreshold ? (
    <span className="text-stock-low font-bold">
      {formatMessage(text.stockLeft, { n: quantity(product.stockTotal) })}
    </span>
  ) : (
    <span className="pos-num">{quantity(product.stockTotal)}</span>
  );
}

/** The unit margin, computed from this product's selling price and its unit cost (FR-21). */
function unitMargin(product: Product, locale: Locale): string {
  return margin(
    marginTenths(grossProfit(product.priceAmount, product.hppAmount), product.priceAmount),
    locale,
  );
}

/**
 * The product table (04-ui-plan.md, 13.12): rows are 56 px because they carry a thumbnail.
 * Sorted by category order then name, no paging (the demo caps products at 200), sticky
 * header. Below 768 px it becomes stacked rows that name each value.
 */
export function ProductsTable({
  products,
  selectedId,
  paneOpen,
  hrefFor,
  messages,
  locale,
}: {
  products: Product[];
  selectedId: string | null;
  /** True while the form pane takes part of the width. */
  paneOpen: boolean;
  hrefFor: (productId: string) => string;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.products;
  // With the pane open the table only shows from 1024 px, where it is narrow until 1280 px.
  const lowPriority = paneOpen ? 'hidden xl:table-cell' : 'hidden lg:table-cell';
  const inlineInstead = paneOpen ? 'xl:hidden' : 'lg:hidden';

  return (
    <>
      <table className="data-table sticky-head max-md:hidden">
        <caption className="sr-only">{text.listHeading}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-12">
              <span className="sr-only">{text.columnPhoto}</span>
            </th>
            <th scope="col">{text.columnName}</th>
            <th scope="col" className={lowPriority}>
              {text.columnCategory}
            </th>
            <th scope="col" className="is-number">
              {text.columnPrice}
            </th>
            <th scope="col" className="is-number">
              {text.columnHpp}
            </th>
            <th scope="col" className="is-number" title={text.marginHint}>
              {text.columnMargin}
            </th>
            <th scope="col" className="is-number">
              {text.columnStock}
            </th>
            <th scope="col">{text.columnStatus}</th>
            <th scope="col">
              <span className="sr-only">{text.columnAction}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr
              key={product.id}
              aria-current={product.id === selectedId ? 'true' : undefined}
              className={`h-14 ${product.isActive ? '' : 'text-ink-muted'}`}
            >
              <td>
                <ProductPhoto sku={product.sku} size="sm" className="pos-photo size-10" />
              </td>
              <th scope="row" className="break-words">
                {product.name}
                <span className="text-ink-muted block text-sm font-normal">
                  <span className="font-mono whitespace-nowrap">{product.sku}</span>
                  <span className={inlineInstead}> · {product.categoryName}</span>
                </span>
              </th>
              <td className={lowPriority}>{product.categoryName}</td>
              <td className="is-number pos-num whitespace-nowrap">{money(product.priceAmount)}</td>
              <td className="is-number pos-num whitespace-nowrap">{money(product.hppAmount)}</td>
              <td className="is-number pos-num whitespace-nowrap">{unitMargin(product, locale)}</td>
              <td className="is-number whitespace-nowrap">
                <StockCell product={product} messages={messages} />
              </td>
              <td>{product.isActive ? text.active : text.inactive}</td>
              <td className="is-number">
                <Link
                  href={hrefFor(product.id)}
                  className="btn btn-text"
                  aria-label={formatMessage(text.editNamed, { name: product.name })}
                >
                  {messages.common.edit}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label={text.listHeading} className="border-line border-t md:hidden">
        {products.map((product) => (
          <li
            key={product.id}
            className={`row-link border-line flex min-h-16 gap-3 border-b py-2 ${
              product.isActive ? '' : 'text-ink-muted'
            }`}
          >
            <ProductPhoto sku={product.sku} size="sm" className="pos-photo size-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="flex justify-between gap-3">
                <Link
                  href={hrefFor(product.id)}
                  className="row-link-target min-w-0 font-semibold break-words"
                >
                  {product.name}
                </Link>
                <span className="pos-num whitespace-nowrap">{money(product.priceAmount)}</span>
              </p>
              <p className="flex flex-wrap justify-between gap-x-3 text-sm">
                <span className="text-ink-muted">
                  <span className="font-mono">{product.sku}</span> · {product.categoryName}
                </span>
                <span>
                  <span className="sr-only">{text.columnStock} </span>
                  <StockCell product={product} messages={messages} /> ·{' '}
                  {product.isActive ? text.active : text.inactive}
                </span>
              </p>
              <p className="text-ink-muted text-sm">
                {text.columnHpp} <span className="pos-num">{money(product.hppAmount)}</span> ·{' '}
                {text.columnMargin} <span className="pos-num">{unitMargin(product, locale)}</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
