import 'server-only';
import { readTransaction } from '@/db/client';
import { DomainError } from '@/domain/errors';
import { isLowStock } from '@/domain/stock';
import { businessDateOf } from '@/domain/time';
import { findBranch } from '@/features/branches/repository';
import type { Clock } from '@/lib/clock';
import { scopeAdmits, type BranchScope } from '@/lib/scope';
import {
  countMovements,
  findLastSettledCount,
  findPendingCountId,
  findStockCount,
  findStockProduct,
  listBranchStock,
  listCountableProducts,
  listMovements,
  listPendingCounts,
  listProductBalances,
} from './repository';
import {
  STOCK_CARD_PAGE_SIZE,
  type DailyCountSheet,
  type PendingCountSummary,
  type StockCard,
  type StockCountView,
  type StockMonitor,
} from './schema';
import { toStockCountView, toStockMovement } from './service';

/**
 * FR-26: every tracked product at every branch in scope, the ones needing attention first.
 * Staff see one branch; the owner sees all of them with the branch named on every row.
 */
export function getMonitor(scope: BranchScope): StockMonitor {
  return readTransaction((tx) => {
    const rows = listBranchStock(tx, scope);
    return { rows, lowStockCount: rows.filter((row) => row.isLowStock).length };
  });
}

/**
 * One product's ledger at one branch, newest first, each movement with the balance after it
 * (FR-26). A branch outside the scope, an unknown product, or one whose stock is not tracked
 * is `not_found` — the same answer, so a staff session cannot probe either (FR-41).
 */
export function getProductCard(
  scope: BranchScope,
  branchId: string,
  productId: string,
  page: number,
): StockCard {
  if (!scopeAdmits(scope, branchId)) {
    throw new DomainError('not_found');
  }
  return readTransaction((tx) => {
    const product = findStockProduct(tx, productId);
    if (!product || !product.trackStock || product.lowStockThreshold === null) {
      throw new DomainError('not_found');
    }
    const balances = listProductBalances(tx, scope, productId);
    const here = balances.find((row) => row.branchId === branchId);
    if (!here) {
      throw new DomainError('not_found');
    }
    const totalItems = countMovements(tx, branchId, productId);
    const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
    return {
      product: {
        id: product.id,
        sku: product.sku,
        name: product.name,
        isActive: product.isActive,
      },
      branch: { id: here.branchId, code: here.branchCode, name: here.branchName },
      quantityOnHand: here.quantityOnHand,
      lowStockThreshold: here.lowStockThreshold,
      isLowStock: isLowStock(here.quantityOnHand, here.lowStockThreshold),
      otherBranches: balances.filter((row) => row.branchId !== branchId),
      page: safePage,
      pageSize: STOCK_CARD_PAGE_SIZE,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / STOCK_CARD_PAGE_SIZE)),
      movements: listMovements(tx, branchId, productId, {
        limit: STOCK_CARD_PAGE_SIZE,
        offset: (safePage - 1) * STOCK_CARD_PAGE_SIZE,
      }).map(toStockMovement),
    };
  });
}

/**
 * FR-47, the branch's sheet: every tracked product at the branch with the quantity on
 * record, the count already sent today if there is one, and the owner's decision on the last
 * settled count. No cost anywhere in the shape (architecture 8.4).
 */
export function getDailyCountSheet(branchId: string, clock: Clock): DailyCountSheet {
  return readTransaction((tx) => {
    const branch = findBranch(tx, { kind: 'one', branchId }, branchId);
    if (!branch) {
      throw new DomainError('not_found');
    }
    const businessDate = businessDateOf(clock.now());
    const openId = findPendingCountId(tx, branchId, businessDate);
    const open = openId === null ? null : findStockCount(tx, { kind: 'one', branchId }, openId);
    const settled = findLastSettledCount(tx, branchId);
    return {
      branch: { id: branch.id, code: branch.code, name: branch.name },
      businessDate,
      rows: listCountableProducts(tx, branchId),
      openCount: open === null ? null : toStockCountView(open),
      lastSettled: settled === null ? null : toStockCountView(settled),
    };
  });
}

/** One stored count, for the owner's decision screen and for the branch's own reading. */
export function getStockCount(scope: BranchScope, stockCountId: string): StockCountView {
  const record = readTransaction((tx) => findStockCount(tx, scope, stockCountId));
  if (!record) {
    throw new DomainError('not_found');
  }
  return toStockCountView(record);
}

/** The counts waiting for the owner, oldest first (04-ui-plan.md 13.15). */
export function listPendingCountSummaries(scope: BranchScope): PendingCountSummary[] {
  return readTransaction((tx) =>
    listPendingCounts(tx, scope).map((row) => ({
      ...row,
      submittedAt: row.submittedAt.toISOString(),
    })),
  );
}
