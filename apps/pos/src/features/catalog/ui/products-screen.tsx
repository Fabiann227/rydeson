import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EmptyState, ResultLine, SubNav } from '@/components/data-views';
import { quantity } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { withQuery } from '@/components/range-picker';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { listProductsAndCategories } from '@/features/catalog/queries';
import type { Product } from '@/features/catalog/schema';
import { getRequestMessages } from '@/lib/i18n';
import { formatMessage } from '@/messages';
import { CategoryManager } from './category-manager';
import { ProductFilters } from './product-filters';
import { ProductForm } from './product-form';
import { ProductsTable } from './products-table';

const CATEGORIES_VIEW = 'kategori';
const STATUS_FILTERS = { aktif: true, nonaktif: false } as const;
const TRACK_FILTERS = { dilacak: true, 'tidak-dilacak': false } as const;

/** Which product, if any, the detail pane shows. */
export type ProductSelection = { kind: 'none' } | { kind: 'new' } | { kind: 'edit'; id: string };

function matches(product: Product, needle: string): boolean {
  return product.name.toLowerCase().includes(needle) || product.sku.toLowerCase().includes(needle);
}

function flagOf<T extends Record<string, boolean>>(table: T, value: string | undefined) {
  return value && value in table ? table[value as keyof T] : null;
}

/**
 * Master Produk (04-ui-plan.md, 13.12): the product table with its form beside it from
 * 1024 px (its own page below that), and the category list as a second view. One query serves
 * all three routes; search, category, status and tracking filters live in the URL.
 */
export async function ProductsScreen({
  query,
  selection,
}: {
  query: RawSearchParams;
  selection: ProductSelection;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.products;
  const { products, categories } = listProductsAndCategories();

  const selected =
    selection.kind === 'edit' ? products.find((product) => product.id === selection.id) : null;
  if (selection.kind === 'edit' && !selected) {
    // Unknown, or removed by the hourly reset: the not-found page says so.
    notFound();
  }
  const showCategories =
    selection.kind === 'none' && singleParam(query.tampilan) === CATEGORIES_VIEW;
  const paneOpen = selection.kind !== 'none';

  const filters = {
    q: singleParam(query.q),
    kategori: singleParam(query.kategori),
    status: singleParam(query.status),
    lacak: singleParam(query.lacak),
  };
  const needle = filters.q?.trim().toLowerCase() ?? '';
  const activeFilter = flagOf(STATUS_FILTERS, filters.status);
  const trackFilter = flagOf(TRACK_FILTERS, filters.lacak);
  const visible = products.filter(
    (product) =>
      (needle === '' || matches(product, needle)) &&
      (!filters.kategori || product.categoryId === filters.kategori) &&
      (activeFilter === null || product.isActive === activeFilter) &&
      (trackFilter === null || product.trackStock === trackFilter),
  );
  const isFiltered = Boolean(filters.q || filters.kategori || filters.status || filters.lacak);
  const listHref = withQuery('/produk', filters);

  return (
    <OfficePage
      heading={text.title}
      note={messages.branches.businessWide}
      action={
        showCategories || paneOpen ? undefined : (
          <Link href={withQuery('/produk/baru', filters)} className="btn btn-primary">
            {text.add}
          </Link>
        )
      }
      subNav={
        <div className={paneOpen ? 'max-lg:hidden' : ''}>
          <SubNav
            label={text.views}
            views={[
              { href: '/produk', label: text.viewList, current: !showCategories },
              {
                href: `/produk?tampilan=${CATEGORIES_VIEW}`,
                label: text.viewCategories,
                current: showCategories,
              },
              // The second sub-view under this menu (04-ui-plan.md 11.2), its own screen.
              { href: '/bahan', label: messages.stock.viewSupplies, current: false },
            ]}
          />
        </div>
      }
    >
      {showCategories ? (
        <CategoryManager categories={categories} />
      ) : (
        <div className="lg:flex lg:items-start lg:gap-6">
          <div className={`min-w-0 flex-1 ${paneOpen ? 'max-lg:hidden' : ''}`}>
            <ProductFilters filters={filters} categories={categories} messages={messages} />
            <ResultLine>{formatMessage(text.count, { n: quantity(visible.length) })}</ResultLine>
            {products.length === 0 ? (
              <EmptyState message={text.empty} />
            ) : visible.length === 0 ? (
              <EmptyState
                message={text.noMatch}
                action={
                  isFiltered ? (
                    <Link href="/produk" className="btn btn-outline">
                      {messages.common.clearFilter}
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <ProductsTable
                products={visible}
                selectedId={selected?.id ?? null}
                paneOpen={paneOpen}
                hrefFor={(productId) => withQuery(`/produk/${productId}`, filters)}
                messages={messages}
                locale={locale}
              />
            )}
            <p className="text-ink-muted mt-4 max-w-prose text-sm">{text.photoNote}</p>
          </div>

          {paneOpen ? (
            <aside className="lg:border-line max-w-lg lg:sticky lg:top-0 lg:max-h-dvh lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:border-l lg:pl-6 xl:w-112">
              <p className="mb-3 lg:hidden">
                <Link href={listHref} className="pos-link inline-flex min-h-11 items-center">
                  {text.backToList}
                </Link>
              </p>
              <ProductForm
                key={selected?.id ?? 'baru'}
                product={selected ?? null}
                categories={categories}
                listHref={listHref}
                justSaved={singleParam(query.disimpan) === '1'}
              />
            </aside>
          ) : null}
        </div>
      )}
    </OfficePage>
  );
}
