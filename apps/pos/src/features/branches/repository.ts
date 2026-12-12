import 'server-only';
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import {
  branches,
  pettyCashAccounts,
  productStock,
  products,
  supplyItems,
  supplyStock,
  users,
} from '@/db/schema';
import type { BranchBlocker } from '@/domain/errors';
import type { BranchScope } from '@/lib/scope';
import { scopeBranchIds } from '@/lib/scope';
import type { Branch, BranchWithCounts } from './schema';

const branchColumns = {
  id: branches.id,
  code: branches.code,
  name: branches.name,
  city: branches.city,
  isActive: branches.isActive,
  isProtected: branches.isProtected,
  taxEnabled: branches.taxEnabled,
  taxRatePercent: branches.taxRatePercent,
};

type BranchRow = {
  id: string;
  code: string;
  name: string;
  city: string;
  isActive: boolean;
  isProtected: boolean;
  taxEnabled: boolean;
  taxRatePercent: number;
};

/** The explicit output shape: timestamps and other internal columns never leave here. */
function toBranch(row: BranchRow): Branch {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    city: row.city,
    isActive: row.isActive,
    isProtected: row.isProtected,
    tax: { enabled: row.taxEnabled, ratePercent: row.taxRatePercent },
  };
}

/** Rule S: the predicate is built here, from the scope, never by a caller. */
export function listBranches(executor: Executor, scope: BranchScope): Branch[] {
  const ids = scopeBranchIds(scope);
  const query = executor.select(branchColumns).from(branches);
  const rows = (ids === null ? query : query.where(inArray(branches.id, ids)))
    .orderBy(asc(branches.code))
    .all();
  return rows.map(toBranch);
}

export function listActiveBranches(executor: Executor, scope: BranchScope): Branch[] {
  return listBranches(executor, scope).filter((branch) => branch.isActive);
}

export function findBranch(
  executor: Executor,
  scope: BranchScope,
  branchId: string,
): Branch | null {
  const ids = scopeBranchIds(scope);
  if (ids !== null && !ids.includes(branchId)) {
    return null;
  }
  const row = executor.select(branchColumns).from(branches).where(eq(branches.id, branchId)).get();
  return row ? toBranch(row) : null;
}

/** Branch codes are unique exactly; names are unique ignoring case. */
export function findBranchIdByCode(executor: Executor, code: string): string | null {
  return (
    executor.select({ id: branches.id }).from(branches).where(eq(branches.code, code)).get()?.id ??
    null
  );
}

export function findBranchIdByName(executor: Executor, name: string): string | null {
  return (
    executor
      .select({ id: branches.id })
      .from(branches)
      .where(sql`${branches.name} = ${name} COLLATE NOCASE`)
      .get()?.id ?? null
  );
}

export function countBranches(executor: Executor): number {
  return executor.select({ total: count() }).from(branches).get()?.total ?? 0;
}

export function listBranchCounts(executor: Executor, branchList: Branch[]): BranchWithCounts[] {
  const rows = executor.all<{ branchId: string; staffCount: number; saleCount: number }>(sql`
    SELECT branches.id AS branchId,
           (SELECT COUNT(*) FROM users WHERE users.branch_id = branches.id) AS staffCount,
           (SELECT COUNT(*) FROM sales WHERE sales.branch_id = branches.id) AS saleCount
      FROM branches
  `);
  const byId = new Map(rows.map((row) => [row.branchId, row]));
  return branchList.map((branch) => {
    const counts = byId.get(branch.id);
    return {
      ...branch,
      staffCount: counts?.staffCount ?? 0,
      saleCount: counts?.saleCount ?? 0,
      hasRecords: findBranchBlockers(executor, branch.id).length > 0,
    };
  });
}

/**
 * What stops a branch from being deleted (FR-38). Stock is a blocker only when the branch has
 * a movement: the balance rows a branch is created with are deleted together with it.
 */
export function findBranchBlockers(executor: Executor, branchId: string): BranchBlocker[] {
  const row = executor.get<{
    sales: number;
    staff: number;
    stock: number;
    cash: number;
  }>(sql`
    SELECT (SELECT COUNT(*) FROM sales WHERE branch_id = ${branchId}) AS sales,
           (SELECT COUNT(*) FROM users WHERE branch_id = ${branchId}) AS staff,
           (SELECT COUNT(*) FROM product_stock_movements WHERE branch_id = ${branchId})
             + (SELECT COUNT(*) FROM supply_stock_movements WHERE branch_id = ${branchId})
             + (SELECT COUNT(*) FROM stock_counts WHERE branch_id = ${branchId}) AS stock,
           (SELECT COUNT(*) FROM expenses WHERE branch_id = ${branchId})
             + (SELECT COUNT(*) FROM deposits WHERE branch_id = ${branchId})
             + (SELECT COUNT(*) FROM petty_cash_entries WHERE branch_id = ${branchId}) AS cash
  `);
  if (!row) {
    return [];
  }
  const blockers: BranchBlocker[] = [];
  if (row.sales > 0) {
    blockers.push('sales');
  }
  if (row.staff > 0) {
    blockers.push('staff');
  }
  if (row.stock > 0) {
    blockers.push('stock');
  }
  if (row.cash > 0) {
    blockers.push('cash');
  }
  return blockers;
}

export type NewBranch = {
  id: string;
  code: string;
  name: string;
  city: string;
  taxEnabled: boolean;
  taxRatePercent: number;
};

/**
 * Creating a branch also creates its balance rows, inside the same transaction: one
 * `product_stock` row per tracked product, one `supply_stock` row per supply item, and one
 * `petty_cash_accounts` row, all at 0. Without them the guarded decrement would start failing
 * for legitimate sales (`docs/database.md`, "Rules not in the DDL", rule 1).
 */
export function insertBranch(tx: Executor, branch: NewBranch, now: Date): void {
  tx.insert(branches)
    .values({ ...branch, isActive: true, isProtected: false, createdAt: now, updatedAt: now })
    .run();

  const trackedProducts = tx
    .select({ id: products.id })
    .from(products)
    .where(eq(products.trackStock, true))
    .all();
  if (trackedProducts.length > 0) {
    tx.insert(productStock)
      .values(
        trackedProducts.map((product) => ({
          branchId: branch.id,
          productId: product.id,
          quantityOnHand: 0,
          updatedAt: now,
        })),
      )
      .run();
  }

  const items = tx.select({ id: supplyItems.id }).from(supplyItems).all();
  if (items.length > 0) {
    tx.insert(supplyStock)
      .values(
        items.map((item) => ({
          stockLocation: branch.id,
          supplyItemId: item.id,
          branchId: branch.id,
          quantityOnHand: 0,
          updatedAt: now,
        })),
      )
      .run();
  }

  tx.insert(pettyCashAccounts)
    .values({ branchId: branch.id, balanceAmount: 0, updatedAt: now })
    .run();
}

export type BranchChanges = Partial<
  Pick<NewBranch, 'name' | 'city' | 'taxEnabled' | 'taxRatePercent'>
> & { isActive?: boolean };

export function updateBranchRow(
  tx: Executor,
  branchId: string,
  changes: BranchChanges,
  now: Date,
): void {
  tx.update(branches)
    .set({ ...changes, updatedAt: now })
    .where(eq(branches.id, branchId))
    .run();
}

/** Deletes the branch with the balance rows it was created with, and nothing else. */
export function deleteBranchRow(tx: Executor, branchId: string): void {
  tx.delete(productStock).where(eq(productStock.branchId, branchId)).run();
  tx.delete(supplyStock).where(eq(supplyStock.branchId, branchId)).run();
  tx.delete(pettyCashAccounts).where(eq(pettyCashAccounts.branchId, branchId)).run();
  tx.delete(branches).where(eq(branches.id, branchId)).run();
}

/** Whether a branch still has a staff account, which blocks deactivation of its last one. */
export function countStaffOfBranch(executor: Executor, branchId: string): number {
  return (
    executor
      .select({ total: count() })
      .from(users)
      .where(and(eq(users.branchId, branchId), eq(users.isActive, true)))
      .get()?.total ?? 0
  );
}
