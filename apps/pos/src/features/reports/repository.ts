import 'server-only';
import { sql, type SQL } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import type { PaymentMethod, SaleStatus } from '@/domain/sale';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';

/**
 * Read-only aggregates. Every query filters on the stored `business_date`, served by the two
 * `sales` indexes, adds the scope's `branch_id` predicate itself (rule S), and excludes void
 * sales unless it says otherwise (FR-29).
 *
 * `features/reports` is one of the two modules allowed to select `sale_items.hpp_amount`
 * (architecture 4 rule 7). Every route it serves is owner-only.
 */
type Range = { from: string; to: string };

function branchFilter(scope: BranchScope, column: string): SQL {
  const ids = scopeBranchIds(scope);
  if (ids === null) {
    return sql`1 = 1`;
  }
  return sql`${sql.raw(column)} IN (${sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  )})`;
}

export type RangeTotalsRow = {
  grossSalesAmount: number;
  discountAmount: number;
  promoDiscountAmount: number;
  taxAmount: number;
  netSalesAmount: number;
  saleCount: number;
  voidedCount: number;
  voidedAmount: number;
};

export function selectRangeTotals(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): RangeTotalsRow {
  const row = executor.get<RangeTotalsRow>(sql`
    SELECT
      COALESCE(SUM(CASE WHEN status = 'completed' THEN subtotal_amount END), 0) AS grossSalesAmount,
      COALESCE(SUM(CASE WHEN status = 'completed' THEN discount_amount END), 0) AS discountAmount,
      COALESCE(SUM(CASE WHEN status = 'completed' THEN promo_discount_amount END), 0)
        AS promoDiscountAmount,
      COALESCE(SUM(CASE WHEN status = 'completed' THEN tax_amount END), 0) AS taxAmount,
      COALESCE(SUM(CASE WHEN status = 'completed' THEN total_amount END), 0) AS netSalesAmount,
      COUNT(CASE WHEN status = 'completed' THEN 1 END) AS saleCount,
      COUNT(CASE WHEN status = 'void' THEN 1 END) AS voidedCount,
      COALESCE(SUM(CASE WHEN status = 'void' THEN total_amount END), 0) AS voidedAmount
    FROM sales
    WHERE business_date BETWEEN ${range.from} AND ${range.to}
      AND ${branchFilter(scope, 'sales.branch_id')}
  `);
  if (!row) {
    throw new Error('The totals query returned no row');
  }
  return row;
}

/**
 * FR-58: cost of goods sold is the sum of the HPP snapshots of the lines of the non-void
 * sales in scope. It is read from `sale_items`, never from `products`, so a later cost change
 * cannot move a past figure (FR-42).
 */
export function selectCostOfGoods(executor: Executor, scope: BranchScope, range: Range): number {
  const row = executor.get<{ costOfGoodsAmount: number }>(sql`
    SELECT COALESCE(SUM(sale_items.hpp_amount * sale_items.quantity), 0) AS costOfGoodsAmount
      FROM sale_items
      JOIN sales ON sales.id = sale_items.sale_id
     WHERE sales.business_date BETWEEN ${range.from} AND ${range.to}
       AND sales.status = 'completed'
       AND ${branchFilter(scope, 'sales.branch_id')}
  `);
  return row?.costOfGoodsAmount ?? 0;
}

export type BranchTotalsRow = {
  branchId: string;
  branchCode: string;
  branchName: string;
  isActive: number;
  netSalesAmount: number;
  saleCount: number;
  costOfGoodsAmount: number;
  voidedCount: number;
  voidedAmount: number;
};

/** One row per branch in scope, including branches with no sale in the range (flow 6 2c). */
export function selectTotalsByBranch(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): BranchTotalsRow[] {
  return executor.all<BranchTotalsRow>(sql`
    SELECT branches.id AS branchId, branches.code AS branchCode, branches.name AS branchName,
           branches.is_active AS isActive,
           COALESCE((SELECT SUM(total_amount) FROM sales
                      WHERE sales.branch_id = branches.id AND sales.status = 'completed'
                        AND sales.business_date BETWEEN ${range.from} AND ${range.to}), 0)
             AS netSalesAmount,
           (SELECT COUNT(*) FROM sales
             WHERE sales.branch_id = branches.id AND sales.status = 'completed'
               AND sales.business_date BETWEEN ${range.from} AND ${range.to}) AS saleCount,
           COALESCE((SELECT SUM(sale_items.hpp_amount * sale_items.quantity)
                       FROM sale_items JOIN sales ON sales.id = sale_items.sale_id
                      WHERE sales.branch_id = branches.id AND sales.status = 'completed'
                        AND sales.business_date BETWEEN ${range.from} AND ${range.to}), 0)
             AS costOfGoodsAmount,
           (SELECT COUNT(*) FROM sales
             WHERE sales.branch_id = branches.id AND sales.status = 'void'
               AND sales.business_date BETWEEN ${range.from} AND ${range.to}) AS voidedCount,
           COALESCE((SELECT SUM(total_amount) FROM sales
                      WHERE sales.branch_id = branches.id AND sales.status = 'void'
                        AND sales.business_date BETWEEN ${range.from} AND ${range.to}), 0)
             AS voidedAmount
      FROM branches
     WHERE ${branchFilter(scope, 'branches.id')}
     ORDER BY netSalesAmount DESC, branches.code ASC
  `);
}

export function selectTotalsByDate(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): { businessDate: string; netSalesAmount: number; saleCount: number }[] {
  return executor.all(sql`
    SELECT business_date AS businessDate, SUM(total_amount) AS netSalesAmount,
           COUNT(*) AS saleCount
    FROM sales
    WHERE business_date BETWEEN ${range.from} AND ${range.to} AND status = 'completed'
      AND ${branchFilter(scope, 'sales.branch_id')}
    GROUP BY business_date
  `);
}

/** Grouped by product id; shows the product's current name (architecture 6.4). */
export function selectTotalsByProduct(
  executor: Executor,
  scope: BranchScope,
  range: Range,
  limit: number | null,
): {
  productId: string;
  productName: string;
  quantity: number;
  grossAmount: number;
  costOfGoodsAmount: number;
}[] {
  return executor.all(sql`
    SELECT sale_items.product_id AS productId, products.name AS productName,
           SUM(sale_items.quantity) AS quantity,
           SUM(sale_items.line_total_amount) AS grossAmount,
           SUM(sale_items.hpp_amount * sale_items.quantity) AS costOfGoodsAmount
    FROM sale_items
    JOIN sales ON sales.id = sale_items.sale_id
    JOIN products ON products.id = sale_items.product_id
    WHERE sales.business_date BETWEEN ${range.from} AND ${range.to}
      AND sales.status = 'completed'
      AND ${branchFilter(scope, 'sales.branch_id')}
    GROUP BY sale_items.product_id
    ORDER BY quantity DESC, products.name COLLATE NOCASE ASC, sale_items.product_id ASC
    LIMIT ${limit ?? -1}
  `);
}

/** Grouped by the category name as sold (the snapshot on the line). */
export function selectTotalsByCategory(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): { categoryName: string; quantity: number; grossAmount: number }[] {
  return executor.all(sql`
    SELECT sale_items.category_name AS categoryName, SUM(sale_items.quantity) AS quantity,
           SUM(sale_items.line_total_amount) AS grossAmount
    FROM sale_items
    JOIN sales ON sales.id = sale_items.sale_id
    WHERE sales.business_date BETWEEN ${range.from} AND ${range.to}
      AND sales.status = 'completed'
      AND ${branchFilter(scope, 'sales.branch_id')}
    GROUP BY sale_items.category_name
    ORDER BY grossAmount DESC, categoryName COLLATE NOCASE ASC
  `);
}

export function selectTotalsByPaymentMethod(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): { method: PaymentMethod; saleCount: number; netSalesAmount: number }[] {
  return executor.all(sql`
    SELECT payment_method AS method, COUNT(*) AS saleCount, SUM(total_amount) AS netSalesAmount
    FROM sales
    WHERE business_date BETWEEN ${range.from} AND ${range.to} AND status = 'completed'
      AND ${branchFilter(scope, 'sales.branch_id')}
    GROUP BY payment_method
  `);
}

export type LowStockRow = {
  branchId: string;
  branchName: string;
  productId: string;
  sku: string;
  name: string;
  quantityOnHand: number;
  lowStockThreshold: number;
  isActive: number;
};

/** FR-31: items at or below their threshold, lowest first, with the branch named. */
export function selectLowStock(executor: Executor, scope: BranchScope): LowStockRow[] {
  return executor.all<LowStockRow>(sql`
    SELECT product_stock.branch_id AS branchId, branches.name AS branchName,
           product_stock.product_id AS productId, products.sku, products.name,
           product_stock.quantity_on_hand AS quantityOnHand,
           products.low_stock_threshold AS lowStockThreshold,
           products.is_active AS isActive
      FROM product_stock
      JOIN branches ON branches.id = product_stock.branch_id
      JOIN products ON products.id = product_stock.product_id
     WHERE product_stock.quantity_on_hand <= products.low_stock_threshold
       AND ${branchFilter(scope, 'product_stock.branch_id')}
     ORDER BY product_stock.quantity_on_hand ASC, products.name COLLATE NOCASE ASC,
              branches.code ASC
  `);
}

/**
 * Slice 2 adds two figures to the dashboard's worklist (04-ui-plan.md 13.9 item 4): how many
 * counts wait for a decision, and how many supply balances sit at or below their threshold.
 * The central store is counted in the supply figure whenever the scope is every branch,
 * because only the owner sees that list and the central store is where a shortage starts.
 */
export function countPendingStockCounts(executor: Executor, scope: BranchScope): number {
  return (
    executor.get<{ total: number }>(sql`
      SELECT COUNT(*) AS total FROM stock_counts
       WHERE status = 'pending' AND ${branchFilter(scope, 'stock_counts.branch_id')}
    `)?.total ?? 0
  );
}

export function countLowSupplyStock(executor: Executor, scope: BranchScope): number {
  const branchIds = scopeBranchIds(scope);
  const central = branchIds === null ? sql`supply_stock.branch_id IS NULL` : sql`1 = 0`;
  return (
    executor.get<{ total: number }>(sql`
      SELECT COUNT(*) AS total
        FROM supply_stock
        JOIN supply_items ON supply_items.id = supply_stock.supply_item_id
       WHERE supply_stock.quantity_on_hand <= supply_items.low_stock_threshold
         AND supply_items.is_active = 1
         AND (${central} OR ${branchFilter(scope, 'supply_stock.branch_id')})
    `)?.total ?? 0
  );
}

/* -------------------------------------------------------------------------- */
/* Cash (FR-59)                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The expense and petty-cash aggregates of the report. `features/cash` owns these tables and
 * writes them; this module only reads them, as it reads `sales` and `sale_items`, because the
 * report is the one place where sales, cost and spending are put beside each other (FR-59).
 */
export type RangeExpensesRow = {
  expensesAmount: number;
  tillAmount: number;
  pettyCashAmount: number;
};

export function selectRangeExpenses(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): RangeExpensesRow {
  const row = executor.get<RangeExpensesRow>(sql`
    SELECT COALESCE(SUM(amount), 0) AS expensesAmount,
           COALESCE(SUM(CASE WHEN source = 'till' THEN amount END), 0) AS tillAmount,
           COALESCE(SUM(CASE WHEN source = 'petty_cash' THEN amount END), 0) AS pettyCashAmount
      FROM expenses
     WHERE business_date BETWEEN ${range.from} AND ${range.to}
       AND status = 'recorded'
       AND ${branchFilter(scope, 'expenses.branch_id')}
  `);
  return row ?? { expensesAmount: 0, tillAmount: 0, pettyCashAmount: 0 };
}

export function selectExpensesByCategory(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): { category: string; amount: number; expenseCount: number }[] {
  return executor.all<{ category: string; amount: number; expenseCount: number }>(sql`
    SELECT category, SUM(amount) AS amount, COUNT(*) AS expenseCount
      FROM expenses
     WHERE business_date BETWEEN ${range.from} AND ${range.to}
       AND status = 'recorded'
       AND ${branchFilter(scope, 'expenses.branch_id')}
     GROUP BY category
     ORDER BY amount DESC, category ASC
  `);
}

export function selectExpensesByBranch(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): { branchId: string; expensesAmount: number }[] {
  return executor.all<{ branchId: string; expensesAmount: number }>(sql`
    SELECT branch_id AS branchId, SUM(amount) AS expensesAmount
      FROM expenses
     WHERE business_date BETWEEN ${range.from} AND ${range.to}
       AND status = 'recorded'
       AND ${branchFilter(scope, 'expenses.branch_id')}
     GROUP BY branch_id
  `);
}

/**
 * FR-59: the petty-cash movement of the range. The ledger carries an instant and not a
 * business date, so the window is the WIB day boundaries the caller passes as epoch
 * milliseconds; `balanceAmount` is the balance now, which is a stock and not a flow.
 */
export type PettyCashMovementRow = {
  toppedUpAmount: number;
  spentAmount: number;
  balanceAmount: number;
};

export function selectPettyCashMovement(
  executor: Executor,
  scope: BranchScope,
  window: { fromMs: number; toMs: number },
): PettyCashMovementRow {
  const row = executor.get<PettyCashMovementRow>(sql`
    SELECT COALESCE((SELECT SUM(amount_delta) FROM petty_cash_entries
                      WHERE kind = 'top_up'
                        AND created_at >= ${window.fromMs} AND created_at < ${window.toMs}
                        AND ${branchFilter(scope, 'petty_cash_entries.branch_id')}), 0)
             AS toppedUpAmount,
           COALESCE((SELECT -SUM(amount_delta) FROM petty_cash_entries
                      WHERE kind IN ('expense', 'expense_void')
                        AND created_at >= ${window.fromMs} AND created_at < ${window.toMs}
                        AND ${branchFilter(scope, 'petty_cash_entries.branch_id')}), 0)
             AS spentAmount,
           COALESCE((SELECT SUM(balance_amount) FROM petty_cash_accounts
                      WHERE ${branchFilter(scope, 'petty_cash_accounts.branch_id')}), 0)
             AS balanceAmount
  `);
  return row ?? { toppedUpAmount: 0, spentAmount: 0, balanceAmount: 0 };
}

/* -------------------------------------------------------------------------- */
/* Promos (FR-57, FR-59)                                                      */
/* -------------------------------------------------------------------------- */

/**
 * FR-57, FR-59: claims and the rupiah given away, per promo and per branch, over the range.
 *
 * The range is the **sale** business date, joined through `promo_claims.sale_id`, because the
 * claim is part of that sale and the report asks what a period gave away. Void sales are
 * included on purpose: FR-29 excludes a void sale from the sales figures, and architecture 6.4
 * keeps the claim in place with its discount because the claim happened — a customer who was
 * given a promo and then had the transaction cancelled still used one of the claims.
 *
 * `features/reports` only reads these tables; `features/promos` owns and writes them.
 */
export type PromoClaimTotalsRow = {
  promoId: string;
  promoName: string;
  ruleType: string;
  ruleValue: number;
  claimCount: number;
  discountGivenAmount: number;
};

export function selectPromoClaimsByPromo(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): PromoClaimTotalsRow[] {
  return executor.all<PromoClaimTotalsRow>(sql`
    SELECT promos.id AS promoId, promos.name AS promoName,
           promos.rule_type AS ruleType, promos.rule_value AS ruleValue,
           COUNT(*) AS claimCount,
           COALESCE(SUM(promo_claims.discount_amount), 0) AS discountGivenAmount
      FROM promo_claims
      JOIN sales ON sales.id = promo_claims.sale_id
      JOIN promos ON promos.id = promo_claims.promo_id
     WHERE sales.business_date BETWEEN ${range.from} AND ${range.to}
       AND ${branchFilter(scope, 'promo_claims.branch_id')}
     GROUP BY promos.id
     ORDER BY discountGivenAmount DESC, promos.name COLLATE NOCASE ASC
  `);
}

/** One row per branch in scope, including branches with no claim in the range (FR-59). */
export function selectPromoClaimsByBranch(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): { branchId: string; claimCount: number; discountGivenAmount: number }[] {
  return executor.all(sql`
    SELECT branches.id AS branchId,
           (SELECT COUNT(*) FROM promo_claims
              JOIN sales ON sales.id = promo_claims.sale_id
             WHERE promo_claims.branch_id = branches.id
               AND sales.business_date BETWEEN ${range.from} AND ${range.to}) AS claimCount,
           COALESCE((SELECT SUM(promo_claims.discount_amount) FROM promo_claims
                       JOIN sales ON sales.id = promo_claims.sale_id
                      WHERE promo_claims.branch_id = branches.id
                        AND sales.business_date BETWEEN ${range.from} AND ${range.to}), 0)
             AS discountGivenAmount
      FROM branches
     WHERE ${branchFilter(scope, 'branches.id')}
     ORDER BY branches.code ASC
  `);
}

/** FR-31, FR-52: how many staff notes in scope the owner has not read yet (slice 4). */
export function countUnreadNotes(executor: Executor, scope: BranchScope): number {
  return (
    executor.get<{ total: number }>(sql`
      SELECT COUNT(*) AS total FROM staff_notes
       WHERE read_at IS NULL AND ${branchFilter(scope, 'staff_notes.branch_id')}
    `)?.total ?? 0
  );
}

/** FR-31: how many deposits wait for the owner's decision, in scope. */
export function countWaitingDeposits(executor: Executor, scope: BranchScope): number {
  return (
    executor.get<{ total: number }>(sql`
      SELECT COUNT(*) AS total FROM deposits
       WHERE status = 'submitted' AND ${branchFilter(scope, 'deposits.branch_id')}
    `)?.total ?? 0
  );
}

/**
 * FR-60: one row per transaction in range, with the figures the file carries. The cost of
 * goods is the sum of the line HPP snapshots of **that sale** — read from `sale_items`,
 * never from `products`, so a later cost change cannot move a past row (FR-42).
 *
 * Void sales are included, with their status named, and their own stored figures. Excluding
 * them would make the file disagree with `/transaksi`, which lists them; counting them in
 * the sums would make it disagree with `/laporan`, which does not. Keeping the rows and the
 * status column lets the reader reproduce either, and `/kelola-data` says which rows to sum
 * to reproduce the report (04-ui-plan.md 13.26).
 */
export type TransactionExportRow = {
  branchName: string;
  branchCode: string;
  saleNumber: string;
  businessDate: string;
  completedAt: number;
  accountName: string;
  status: SaleStatus;
  subtotalAmount: number;
  discountAmount: number;
  promoDiscountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  costOfGoodsAmount: number;
};

export function selectTransactionsForExport(
  executor: Executor,
  scope: BranchScope,
  range: Range,
): TransactionExportRow[] {
  return executor.all<TransactionExportRow>(sql`
    SELECT branches.name AS branchName, branches.code AS branchCode,
           sales.sale_number AS saleNumber, sales.business_date AS businessDate,
           sales.completed_at AS completedAt, users.display_name AS accountName,
           sales.status, sales.subtotal_amount AS subtotalAmount,
           sales.discount_amount AS discountAmount,
           sales.promo_discount_amount AS promoDiscountAmount,
           sales.tax_amount AS taxAmount, sales.total_amount AS totalAmount,
           sales.payment_method AS paymentMethod,
           COALESCE((SELECT SUM(sale_items.hpp_amount * sale_items.quantity)
                       FROM sale_items WHERE sale_items.sale_id = sales.id), 0)
             AS costOfGoodsAmount
      FROM sales
      JOIN branches ON branches.id = sales.branch_id
      JOIN users ON users.id = sales.completed_by_id
     WHERE sales.business_date BETWEEN ${range.from} AND ${range.to}
       AND ${branchFilter(scope, 'sales.branch_id')}
     ORDER BY sales.business_date, sales.completed_at, sales.sale_number
  `);
}
