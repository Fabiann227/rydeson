import 'server-only';
import { and, asc, count, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { Executor } from '@/db/client';
import {
  branches,
  productStock,
  productStockMovements,
  products,
  stockCountLines,
  stockCounts,
  users,
} from '@/db/schema';
import type { Role } from '@/domain/permissions';
import type {
  AdjustmentReason,
  StockCountDecision,
  StockCountStatus,
  StockMovementType,
} from '@/domain/stock';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';

export type ProductMovementInput = {
  branchId: string;
  productId: string;
  type: StockMovementType;
  quantityDelta: number;
  reason: AdjustmentReason | null;
  saleId: string | null;
  stockCountId: string | null;
  userId: string;
  idempotencyKey: string | null;
  now: Date;
};

export type MovementOutcome =
  | { applied: true; movementId: number; quantityOnHand: number }
  /** `available` is `null` when the (branch, product) pair has no balance row at all. */
  | { applied: false; available: number | null };

/**
 * **The only writer of branch product stock.** Inside the caller's transaction it moves the
 * maintained balance and appends the ledger row together, so invariant P holds at all times:
 * `product_stock.quantity_on_hand` equals the sum of that branch's movements for that product.
 *
 * The balance update is conditional and names the branch (architecture 6.5), which is what
 * makes two branches selling their own last unit both succeed while two staff at one branch
 * selling the same last unit cannot. Zero rows changed means insufficient stock at that
 * branch or no balance row, and nothing is written.
 */
export function applyProductMovement(tx: Executor, input: ProductMovementInput): MovementOutcome {
  const updated = tx
    .update(productStock)
    .set({
      quantityOnHand: sql`${productStock.quantityOnHand} + ${input.quantityDelta}`,
      updatedAt: input.now,
    })
    .where(
      and(
        eq(productStock.branchId, input.branchId),
        eq(productStock.productId, input.productId),
        sql`${productStock.quantityOnHand} + ${input.quantityDelta} >= 0`,
      ),
    )
    .returning({ quantityOnHand: productStock.quantityOnHand })
    .get();

  if (!updated) {
    return { applied: false, available: findBalance(tx, input.branchId, input.productId) };
  }

  const movement = tx
    .insert(productStockMovements)
    .values({
      branchId: input.branchId,
      productId: input.productId,
      type: input.type,
      quantityDelta: input.quantityDelta,
      reason: input.reason,
      saleId: input.saleId,
      stockCountId: input.stockCountId,
      userId: input.userId,
      idempotencyKey: input.idempotencyKey,
      createdAt: input.now,
    })
    .returning({ id: productStockMovements.id })
    .get();

  return { applied: true, movementId: movement.id, quantityOnHand: updated.quantityOnHand };
}

export function findBalance(
  executor: Executor,
  branchId: string,
  productId: string,
): number | null {
  const row = executor
    .select({ quantityOnHand: productStock.quantityOnHand })
    .from(productStock)
    .where(and(eq(productStock.branchId, branchId), eq(productStock.productId, productId)))
    .get();
  return row?.quantityOnHand ?? null;
}

export type StockProductRecord = {
  id: string;
  sku: string;
  name: string;
  trackStock: boolean;
  lowStockThreshold: number | null;
  isActive: boolean;
};

export function findStockProduct(executor: Executor, productId: string): StockProductRecord | null {
  const row = executor
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      trackStock: products.trackStock,
      lowStockThreshold: products.lowStockThreshold,
      isActive: products.isActive,
    })
    .from(products)
    .where(eq(products.id, productId))
    .get();
  return row ?? null;
}

/** For replaying an owner's stock entry: which movement, if any, carries this key. */
export function findMovementKey(
  executor: Executor,
  idempotencyKey: string,
): { id: number; branchId: string; productId: string } | null {
  const row = executor
    .select({
      id: productStockMovements.id,
      branchId: productStockMovements.branchId,
      productId: productStockMovements.productId,
    })
    .from(productStockMovements)
    .where(eq(productStockMovements.idempotencyKey, idempotencyKey))
    .get();
  return row ?? null;
}

/** The `sale` movements of one sale: what a void must reverse, at the sale's own branch. */
export function listSaleMovements(
  executor: Executor,
  saleId: string,
): { branchId: string; productId: string; quantityDelta: number }[] {
  return executor
    .select({
      branchId: productStockMovements.branchId,
      productId: productStockMovements.productId,
      quantityDelta: productStockMovements.quantityDelta,
    })
    .from(productStockMovements)
    .where(and(eq(productStockMovements.saleId, saleId), eq(productStockMovements.type, 'sale')))
    .orderBy(asc(productStockMovements.id))
    .all();
}

export type MovementRecord = {
  id: number;
  branchId: string;
  productId: string;
  type: StockMovementType;
  quantityDelta: number;
  reason: AdjustmentReason | null;
  saleId: string | null;
  saleNumber: string | null;
  user: { role: Role; displayName: string };
  createdAt: Date;
  /** Stock on hand at that branch right after this movement. */
  balanceAfter: number;
};

type MovementRow = {
  id: number;
  branch_id: string;
  product_id: string;
  type: StockMovementType;
  quantity_delta: number;
  reason: AdjustmentReason | null;
  sale_id: string | null;
  sale_number: string | null;
  user_role: Role;
  user_display_name: string;
  created_at: number;
  balance_after: number;
};

function toMovementRecord(row: MovementRow): MovementRecord {
  return {
    id: row.id,
    branchId: row.branch_id,
    productId: row.product_id,
    type: row.type,
    quantityDelta: row.quantity_delta,
    reason: row.reason,
    saleId: row.sale_id,
    saleNumber: row.sale_number,
    user: { role: row.user_role, displayName: row.user_display_name },
    createdAt: new Date(row.created_at),
    balanceAfter: row.balance_after,
  };
}

/**
 * One (branch, product) ledger with the running balance, computed at read time and not
 * stored. The window must see the whole ledger of that pair before any page is applied, so
 * it sits in a subquery.
 */
function selectLedger(
  executor: Executor,
  branchId: string,
  productId: string,
  tail: SQL,
): MovementRecord[] {
  const rows = executor.all<MovementRow>(sql`
    SELECT ledger.*, users.role AS user_role, users.display_name AS user_display_name,
           sales.sale_number AS sale_number
    FROM (
      SELECT id, branch_id, product_id, type, quantity_delta, reason, sale_id, user_id,
             created_at,
             SUM(quantity_delta) OVER (PARTITION BY branch_id, product_id ORDER BY id)
               AS balance_after
      FROM product_stock_movements
      WHERE branch_id = ${branchId} AND product_id = ${productId}
    ) AS ledger
    JOIN users ON users.id = ledger.user_id
    LEFT JOIN sales ON sales.id = ledger.sale_id
    ${tail}
  `);
  return rows.map(toMovementRecord);
}

/** Newest first (FR-26). */
export function listMovements(
  executor: Executor,
  branchId: string,
  productId: string,
  page: { limit: number; offset: number },
): MovementRecord[] {
  return selectLedger(
    executor,
    branchId,
    productId,
    sql`ORDER BY ledger.id DESC LIMIT ${page.limit} OFFSET ${page.offset}`,
  );
}

export function findMovement(
  executor: Executor,
  branchId: string,
  productId: string,
  movementId: number,
): MovementRecord | null {
  return (
    selectLedger(executor, branchId, productId, sql`WHERE ledger.id = ${movementId}`)[0] ?? null
  );
}

export function countMovements(executor: Executor, branchId: string, productId: string): number {
  return (
    executor
      .select({ total: count() })
      .from(productStockMovements)
      .where(
        and(
          eq(productStockMovements.branchId, branchId),
          eq(productStockMovements.productId, productId),
        ),
      )
      .get()?.total ?? 0
  );
}

export type BranchStockRow = {
  branchId: string;
  branchCode: string;
  branchName: string;
  productId: string;
  sku: string;
  name: string;
  categoryName: string;
  quantityOnHand: number;
  lowStockThreshold: number;
  isActive: boolean;
  isLowStock: boolean;
};

type BranchStockDbRow = {
  branch_id: string;
  branch_code: string;
  branch_name: string;
  product_id: string;
  sku: string;
  name: string;
  category_name: string;
  quantity_on_hand: number;
  low_stock_threshold: number;
  is_active: number;
  is_low_stock: number;
};

/**
 * Rule S: the branch predicate is built here from the scope. Low stock first, then the
 * lowest quantity, then the product name, then the branch code (FR-26).
 *
 * `BranchStockRow` has no cost field, which is why staff may read it (architecture 8.4).
 */
export function listBranchStock(executor: Executor, scope: BranchScope): BranchStockRow[] {
  const ids = scopeBranchIds(scope);
  const branchFilter =
    ids === null
      ? sql`1 = 1`
      : sql`product_stock.branch_id IN (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )})`;
  const rows = executor.all<BranchStockDbRow>(sql`
    SELECT product_stock.branch_id, branches.code AS branch_code, branches.name AS branch_name,
           product_stock.product_id, products.sku, products.name,
           categories.name AS category_name, product_stock.quantity_on_hand,
           products.low_stock_threshold, products.is_active,
           product_stock.quantity_on_hand <= products.low_stock_threshold AS is_low_stock
      FROM product_stock
      JOIN branches ON branches.id = product_stock.branch_id
      JOIN products ON products.id = product_stock.product_id
      JOIN categories ON categories.id = products.category_id
     WHERE ${branchFilter}
     ORDER BY is_low_stock DESC, product_stock.quantity_on_hand ASC,
              products.name COLLATE NOCASE ASC, branches.code ASC
  `);
  return rows.map((row) => ({
    branchId: row.branch_id,
    branchCode: row.branch_code,
    branchName: row.branch_name,
    productId: row.product_id,
    sku: row.sku,
    name: row.name,
    categoryName: row.category_name,
    quantityOnHand: row.quantity_on_hand,
    lowStockThreshold: row.low_stock_threshold,
    isActive: row.is_active === 1,
    isLowStock: row.is_low_stock === 1,
  }));
}

/** One product's balance at every branch in scope, for the stock card's header. */
export function listProductBalances(
  executor: Executor,
  scope: BranchScope,
  productId: string,
): BranchStockRow[] {
  return listBranchStock(executor, scope).filter((row) => row.productId === productId);
}

/* -------------------------------------------------------------------------- */
/* The daily count (FR-47)                                                    */
/* -------------------------------------------------------------------------- */

export type CountableProductRow = {
  productId: string;
  sku: string;
  name: string;
  recordedQuantity: number;
  lowStockThreshold: number;
  isLowStock: boolean;
};

/**
 * What one branch can count: every tracked product with a balance row there, the ones at or
 * below their threshold first (04-ui-plan.md 13.4). No cost column — the branch reads this.
 */
export function listCountableProducts(executor: Executor, branchId: string): CountableProductRow[] {
  return listBranchStock(executor, { kind: 'one', branchId }).map((row) => ({
    productId: row.productId,
    sku: row.sku,
    name: row.name,
    recordedQuantity: row.quantityOnHand,
    lowStockThreshold: row.lowStockThreshold,
    isLowStock: row.isLowStock,
  }));
}

export type NewStockCount = {
  id: string;
  branchId: string;
  businessDate: string;
  submittedById: string;
  lines: { productId: string; countedQuantity: number; recordedQuantity: number }[];
};

/**
 * The count and its lines. **No balance moves here** (FR-47): the lines record what was
 * counted beside what was recorded, and only the owner's confirmation produces a movement.
 */
export function insertStockCount(tx: Executor, input: NewStockCount, now: Date): void {
  tx.insert(stockCounts)
    .values({
      id: input.id,
      branchId: input.branchId,
      businessDate: input.businessDate,
      status: 'pending',
      submittedById: input.submittedById,
      submittedAt: now,
      settledById: null,
      settledAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();
  tx.insert(stockCountLines)
    .values(
      input.lines.map((line) => ({
        stockCountId: input.id,
        productId: line.productId,
        countedQuantity: line.countedQuantity,
        recordedQuantity: line.recordedQuantity,
        variance: line.countedQuantity - line.recordedQuantity,
        decision: 'pending' as const,
        movementId: null,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .run();
}

/** The pending count of a branch and date, if one is open (flow 2 2b). */
export function findPendingCountId(
  executor: Executor,
  branchId: string,
  businessDate: string,
): string | null {
  const row = executor
    .select({ id: stockCounts.id })
    .from(stockCounts)
    .where(
      and(
        eq(stockCounts.branchId, branchId),
        eq(stockCounts.businessDate, businessDate),
        eq(stockCounts.status, 'pending'),
      ),
    )
    .get();
  return row?.id ?? null;
}

export type StockCountLineRecord = {
  productId: string;
  sku: string;
  name: string;
  countedQuantity: number;
  recordedQuantity: number;
  variance: number;
  decision: StockCountDecision;
  movementId: number | null;
};

export type StockCountRecord = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  status: StockCountStatus;
  submittedBy: { role: Role; displayName: string };
  submittedAt: Date;
  settledBy: { role: Role; displayName: string } | null;
  settledAt: Date | null;
  lines: StockCountLineRecord[];
};

function listCountLines(executor: Executor, stockCountId: string): StockCountLineRecord[] {
  return (
    executor
      .select({
        productId: stockCountLines.productId,
        sku: products.sku,
        name: products.name,
        countedQuantity: stockCountLines.countedQuantity,
        recordedQuantity: stockCountLines.recordedQuantity,
        variance: stockCountLines.variance,
        decision: stockCountLines.decision,
        movementId: stockCountLines.movementId,
      })
      .from(stockCountLines)
      .innerJoin(products, eq(products.id, stockCountLines.productId))
      .where(eq(stockCountLines.stockCountId, stockCountId))
      // The variances first, largest shortfall first: what the owner has to decide is on top.
      .orderBy(
        sql`${stockCountLines.variance} = 0`,
        asc(stockCountLines.variance),
        sql`${products.name} COLLATE NOCASE`,
      )
      .all()
  );
}

const settledBy = (role: Role | null, displayName: string | null) =>
  role !== null && displayName !== null ? { role, displayName } : null;

/** The second `users` row a settled count names: who settled it, beside who submitted it. */
const settler = alias(users, 'settler');

const countHeadColumns = {
  id: stockCounts.id,
  branchId: stockCounts.branchId,
  branchName: branches.name,
  branchCode: branches.code,
  businessDate: stockCounts.businessDate,
  status: stockCounts.status,
  submittedRole: users.role,
  submittedName: users.displayName,
  submittedAt: stockCounts.submittedAt,
  settledAt: stockCounts.settledAt,
  settledRole: settler.role,
  settledName: settler.displayName,
};

type CountHeadRow = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  status: StockCountStatus;
  submittedRole: Role;
  submittedName: string;
  submittedAt: Date;
  settledAt: Date | null;
  settledRole: Role | null;
  settledName: string | null;
};

function toCountRecord(executor: Executor, row: CountHeadRow): StockCountRecord {
  return {
    id: row.id,
    branchId: row.branchId,
    branchName: row.branchName,
    branchCode: row.branchCode,
    businessDate: row.businessDate,
    status: row.status,
    submittedBy: { role: row.submittedRole, displayName: row.submittedName },
    submittedAt: row.submittedAt,
    settledBy: settledBy(row.settledRole, row.settledName),
    settledAt: row.settledAt,
    lines: listCountLines(executor, row.id),
  };
}

/** Rule S: the branch predicate comes from the scope, so another branch's count is `null`. */
export function findStockCount(
  executor: Executor,
  scope: BranchScope,
  stockCountId: string,
): StockCountRecord | null {
  const ids = scopeBranchIds(scope);
  const row = executor
    .select(countHeadColumns)
    .from(stockCounts)
    .innerJoin(branches, eq(branches.id, stockCounts.branchId))
    .innerJoin(users, eq(users.id, stockCounts.submittedById))
    .leftJoin(settler, eq(settler.id, stockCounts.settledById))
    .where(
      ids === null
        ? eq(stockCounts.id, stockCountId)
        : and(eq(stockCounts.id, stockCountId), inArray(stockCounts.branchId, ids)),
    )
    .get();
  return row ? toCountRecord(executor, row) : null;
}

/** The newest settled count of one branch: how the branch learns the owner's decision. */
export function findLastSettledCount(
  executor: Executor,
  branchId: string,
): StockCountRecord | null {
  const row = executor
    .select(countHeadColumns)
    .from(stockCounts)
    .innerJoin(branches, eq(branches.id, stockCounts.branchId))
    .innerJoin(users, eq(users.id, stockCounts.submittedById))
    .leftJoin(settler, eq(settler.id, stockCounts.settledById))
    .where(and(eq(stockCounts.branchId, branchId), eq(stockCounts.status, 'settled')))
    .orderBy(sql`${stockCounts.settledAt} DESC`)
    .limit(1)
    .get();
  return row ? toCountRecord(executor, row) : null;
}

export type PendingCountRow = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  varianceCount: number;
  submittedAt: Date;
};

/** Every count waiting for the owner, oldest first (04-ui-plan.md 13.15). */
export function listPendingCounts(executor: Executor, scope: BranchScope): PendingCountRow[] {
  const ids = scopeBranchIds(scope);
  return executor
    .select({
      id: stockCounts.id,
      branchId: stockCounts.branchId,
      branchName: branches.name,
      branchCode: branches.code,
      businessDate: stockCounts.businessDate,
      submittedAt: stockCounts.submittedAt,
      varianceCount: sql<number>`(SELECT COUNT(*) FROM stock_count_lines
                                   WHERE stock_count_lines.stock_count_id = stock_counts.id
                                     AND stock_count_lines.variance <> 0)`,
    })
    .from(stockCounts)
    .innerJoin(branches, eq(branches.id, stockCounts.branchId))
    .where(
      ids === null
        ? eq(stockCounts.status, 'pending')
        : and(eq(stockCounts.status, 'pending'), inArray(stockCounts.branchId, ids)),
    )
    .orderBy(asc(stockCounts.businessDate), asc(branches.code))
    .all();
}

/**
 * `pending → settled`, guarded (`docs/database.md`, "Status transitions"). Zero rows changed
 * means another session settled it already, which the service answers `409`.
 */
export function settleStockCount(
  tx: Executor,
  stockCountId: string,
  settledById: string,
  now: Date,
): boolean {
  const updated = tx
    .update(stockCounts)
    .set({ status: 'settled', settledById, settledAt: now, updatedAt: now })
    .where(and(eq(stockCounts.id, stockCountId), eq(stockCounts.status, 'pending')))
    .returning({ id: stockCounts.id })
    .all();
  return updated.length === 1;
}

/** One line's decision, and the adjustment movement a confirmed variance produced. */
export function setCountLineDecision(
  tx: Executor,
  stockCountId: string,
  productId: string,
  decision: StockCountDecision,
  movementId: number | null,
  now: Date,
): void {
  tx.update(stockCountLines)
    .set({ decision, movementId, updatedAt: now })
    .where(
      and(eq(stockCountLines.stockCountId, stockCountId), eq(stockCountLines.productId, productId)),
    )
    .run();
}

/** Whether the branch has a balance row for the product: the pair the ledger needs. */
export function hasBalanceRow(executor: Executor, branchIds: string[], productId: string): boolean {
  if (branchIds.length === 0) {
    return false;
  }
  return (
    (executor
      .select({ total: count() })
      .from(productStock)
      .where(and(inArray(productStock.branchId, branchIds), eq(productStock.productId, productId)))
      .get()?.total ?? 0) > 0
  );
}
