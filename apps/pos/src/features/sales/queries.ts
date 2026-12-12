import 'server-only';
import { readTransaction } from '@/db/client';
import { DomainError, validationError } from '@/domain/errors';
import { businessDateOf, earliestHistoryDate } from '@/domain/time';
import { findSaleInScope } from '@/features/checkout/repository';
import type { Sale } from '@/features/checkout/schema';
import type { Clock } from '@/lib/clock';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';
import { countSales, listSaleSummaries, type SalesFilter } from './repository';
import { SALES_PAGE_SIZE, type SalesList, type SalesListParams } from './schema';

/**
 * FR-27. Staff see their own branch over any date; the date restriction of revision 1 is
 * replaced by the branch restriction, because scope is now a branch and not a shift.
 */
function resolveFilter(params: SalesListParams, today: string): SalesFilter {
  const base = { status: params.status ?? null, number: params.number ?? null };
  if (params.number && !params.from && !params.to) {
    // Finding a sale by its exact number searches every date in scope.
    return { ...base, from: '0000-01-01', to: '9999-12-31' };
  }
  const from = params.from ?? params.to ?? earliestHistoryDate(today);
  const to = params.to ?? params.from ?? today;
  if (to < from) {
    throw validationError({ to: 'range_end_before_start' });
  }
  return { ...base, from, to };
}

/** Transaction history, newest first, 50 per page (FR-27). */
export function listSales(params: SalesListParams, scope: BranchScope, clock: Clock): SalesList {
  const filter = resolveFilter(params, businessDateOf(clock.now()));
  const page = params.page ?? 1;
  const branchIds = scopeBranchIds(scope);
  return readTransaction((tx) => {
    const totalItems = countSales(tx, scope, filter);
    return {
      range: { from: filter.from, to: filter.to },
      status: filter.status,
      number: filter.number,
      branchId: branchIds !== null && branchIds.length === 1 ? branchIds[0] : null,
      page,
      pageSize: SALES_PAGE_SIZE,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / SALES_PAGE_SIZE)),
      items: listSaleSummaries(tx, scope, filter, {
        limit: SALES_PAGE_SIZE,
        offset: (page - 1) * SALES_PAGE_SIZE,
      }),
    };
  });
}

/**
 * One sale with its lines and its receipt data. A sale of another branch answers `not_found`,
 * the same answer as an id that does not exist (FR-41).
 */
export function getSale(saleId: string, scope: BranchScope): Sale {
  const sale = readTransaction((tx) => findSaleInScope(tx, scope, saleId));
  if (!sale) {
    throw new DomainError('not_found');
  }
  return sale;
}
