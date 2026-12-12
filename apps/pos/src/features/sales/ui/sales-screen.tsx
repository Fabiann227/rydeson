import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EmptyState, ResultLine } from '@/components/data-views';
import { date } from '@/components/format';
import { Pagination, withQuery, type DateRange } from '@/components/range-picker';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { DomainError } from '@/domain/errors';
import type { Locale } from '@/domain/format';
import { isUuid } from '@/domain/ids';
import type { Sale } from '@/features/checkout/schema';
import { getSale, listSales } from '@/features/sales/queries';
import { salesListParamsSchema, type SalesList } from '@/features/sales/schema';
import { getClock } from '@/lib/clock';
import type { BranchScope } from '@/lib/scope';
import { formatMessage, type Messages } from '@/messages';
import { SalesFilters, type SaleFilters } from './sales-filters';
import { SalesTable } from './sales-table';

type ListResult =
  { ok: true; list: SalesList } | { ok: false; field: 'range' | 'number'; message: string };

/** Runs the list query; an invalid URL parameter becomes a message by its field, never a 500. */
export function loadList(
  query: RawSearchParams,
  scope: BranchScope,
  messages: Messages,
): ListResult {
  const params = salesListParamsSchema.safeParse({
    from: singleParam(query.from),
    to: singleParam(query.to),
    status: singleParam(query.status),
    number: singleParam(query.number),
    page: singleParam(query.page),
  });
  if (!params.success) {
    const invalidNumber = params.error.issues.some((issue) => issue.path[0] === 'number');
    return invalidNumber
      ? { ok: false, field: 'number', message: messages.sales.numberInvalid }
      : { ok: false, field: 'range', message: messages.validation.range_invalid_date };
  }
  try {
    return { ok: true, list: listSales(params.data, scope, getClock()) };
  } catch (error) {
    if (error instanceof DomainError && error.code === 'validation_failed') {
      return { ok: false, field: 'range', message: messages.validation.range_end_before_start };
    }
    throw error;
  }
}

export function loadSale(saleId: string, scope: BranchScope): Sale {
  if (!isUuid(saleId)) {
    notFound();
  }
  try {
    return getSale(saleId, scope);
  } catch (error) {
    if (error instanceof DomainError && error.code === 'not_found') {
      notFound();
    }
    throw error;
  }
}

/**
 * The list half of the two transaction ledgers (04-ui-plan.md, 13.3 and 13.11): filters, the
 * result line, the table and paging. The branch column is shown only where there is more than
 * one branch in the session — a staff member sees one branch and nothing says otherwise.
 */
export function SalesLedger({
  path,
  list,
  result,
  filters,
  selectedId,
  showBranch,
  today,
  messages,
  locale,
}: {
  path: string;
  list: SalesList | null;
  result: ListResult;
  filters: SaleFilters;
  selectedId: string | null;
  showBranch: boolean;
  today: string;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.sales;
  const isFiltered = Boolean(filters.from || filters.to || filters.status || filters.number);
  // A search by number alone covers every date, so no range is "in force" then.
  const range: DateRange | null =
    list && !(list.number && !filters.from && !filters.to) ? list.range : null;

  return (
    <>
      <SalesFilters
        path={path}
        range={range}
        today={today}
        filters={filters}
        rangeError={!result.ok && result.field === 'range' ? result.message : null}
        numberError={!result.ok && result.field === 'number' ? result.message : null}
        messages={messages}
      />

      {list ? (
        <section aria-label={text.listHeading} className="mt-6">
          <ResultLine>
            {formatMessage(text.count, { n: list.totalItems })}
            {list.totalPages > 1
              ? ` · ${formatMessage(messages.common.showing, {
                  from: (list.page - 1) * list.pageSize + 1,
                  to: Math.min(list.page * list.pageSize, list.totalItems),
                  total: list.totalItems,
                })}`
              : ''}
            {range && range.from === range.to ? ` · ${date(range.from, locale)}` : ''}
          </ResultLine>

          {list.items.length === 0 ? (
            <EmptyState
              message={
                list.number
                  ? formatMessage(text.numberNotFound, { number: list.number })
                  : isFiltered
                    ? text.emptyFilter
                    : text.emptyToday
              }
              action={
                isFiltered ? (
                  <Link href={path} className="btn btn-outline">
                    {messages.common.clearFilter}
                  </Link>
                ) : (
                  <Link href="/kasir" className="pos-link inline-flex min-h-11 items-center">
                    {text.openCheckout}
                  </Link>
                )
              }
            />
          ) : (
            <SalesTable
              sales={list.items}
              selectedId={selectedId}
              showDate={list.range.from !== list.range.to}
              showBranch={showBranch}
              hrefFor={(saleId) =>
                withQuery(`${path}/${saleId}`, { ...filters, page: filters.page })
              }
              messages={messages}
              locale={locale}
            />
          )}

          <Pagination
            page={list.page}
            totalPages={list.totalPages}
            hrefFor={(page) => withQuery(path, { ...filters, page: String(page) })}
            messages={messages}
          />
        </section>
      ) : null}
    </>
  );
}

/** Reads the filter parameters of either ledger out of the URL. */
export function readSaleFilters(query: RawSearchParams): SaleFilters {
  return {
    from: singleParam(query.from),
    to: singleParam(query.to),
    status: singleParam(query.status),
    number: singleParam(query.number),
    cabang: singleParam(query.cabang),
    page: singleParam(query.page),
  };
}
