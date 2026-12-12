import 'server-only';
import { and, asc, count, eq, sql, type SQL } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import {
  branches,
  distributionLines,
  distributions,
  supplyItems,
  supplyStock,
  supplyStockMovements,
  users,
} from '@/db/schema';
import type { Role } from '@/domain/permissions';
import type { AdjustmentReason } from '@/domain/stock';
import {
  CENTRAL_LOCATION,
  locationBranchId,
  locationKey,
  type DistributionDirection,
  type StockLocation,
  type SupplyMovementType,
  type SupplyUnit,
} from '@/domain/supply';
import { scopeBranchIds } from '@/lib/scope';
import type { SupplyStockScope } from './schema';

/**
 * All SQL for `supply_stock`, `supply_stock_movements`, `distributions` and
 * `distribution_lines`. It also **reads** `supply_items` for the name, the unit and the
 * threshold a balance is judged against; writes to that table belong to `features/catalog`,
 * and its per-unit cost column is never named here (architecture §4 rule 7, §8.4).
 */

export type SupplyMovementInput = {
  location: StockLocation;
  supplyItemId: string;
  type: SupplyMovementType;
  quantityDelta: number;
  reason: AdjustmentReason | null;
  distributionId: string | null;
  userId: string;
  idempotencyKey: string | null;
  now: Date;
};

export type SupplyMovementOutcome =
  | { applied: true; movementId: number; quantityOnHand: number }
  /** `available` is `null` when the (location, item) pair has no balance row at all. */
  | { applied: false; available: number | null };

/**
 * **The only writer of supply stock.** Inside the caller's transaction it moves the
 * maintained balance and appends the ledger row together, so invariant S holds at all times:
 * `supply_stock.quantity_on_hand` equals the sum of the movements at that `stock_location`.
 *
 * The update is conditional and names the location (`docs/database.md`, "The guarded
 * decrement"), so two branches drawing on their own balance both succeed while two
 * distributions emptying the same central balance cannot. Zero rows changed means too little
 * at that location or no balance row, and nothing is written.
 */
export function applySupplyMovement(
  tx: Executor,
  input: SupplyMovementInput,
): SupplyMovementOutcome {
  const key = locationKey(input.location);
  const updated = tx
    .update(supplyStock)
    .set({
      quantityOnHand: sql`${supplyStock.quantityOnHand} + ${input.quantityDelta}`,
      updatedAt: input.now,
    })
    .where(
      and(
        eq(supplyStock.stockLocation, key),
        eq(supplyStock.supplyItemId, input.supplyItemId),
        sql`${supplyStock.quantityOnHand} + ${input.quantityDelta} >= 0`,
      ),
    )
    .returning({ quantityOnHand: supplyStock.quantityOnHand })
    .get();

  if (!updated) {
    return { applied: false, available: findSupplyBalance(tx, input.location, input.supplyItemId) };
  }

  const movement = tx
    .insert(supplyStockMovements)
    .values({
      stockLocation: key,
      branchId: locationBranchId(input.location),
      supplyItemId: input.supplyItemId,
      type: input.type,
      quantityDelta: input.quantityDelta,
      reason: input.reason,
      distributionId: input.distributionId,
      userId: input.userId,
      idempotencyKey: input.idempotencyKey,
      createdAt: input.now,
    })
    .returning({ id: supplyStockMovements.id })
    .get();

  return { applied: true, movementId: movement.id, quantityOnHand: updated.quantityOnHand };
}

export function findSupplyBalance(
  executor: Executor,
  location: StockLocation,
  supplyItemId: string,
): number | null {
  const row = executor
    .select({ quantityOnHand: supplyStock.quantityOnHand })
    .from(supplyStock)
    .where(
      and(
        eq(supplyStock.stockLocation, locationKey(location)),
        eq(supplyStock.supplyItemId, supplyItemId),
      ),
    )
    .get();
  return row?.quantityOnHand ?? null;
}

export type SupplyItemRecord = {
  id: string;
  name: string;
  unit: SupplyUnit;
  lowStockThreshold: number;
  isActive: boolean;
};

/** The item without its cost: what this feature is allowed to know about one. */
export function findSupplyItemBasics(
  executor: Executor,
  supplyItemId: string,
): SupplyItemRecord | null {
  const row = executor
    .select({
      id: supplyItems.id,
      name: supplyItems.name,
      unit: supplyItems.unit,
      lowStockThreshold: supplyItems.lowStockThreshold,
      isActive: supplyItems.isActive,
    })
    .from(supplyItems)
    .where(eq(supplyItems.id, supplyItemId))
    .get();
  return row ?? null;
}

export function listSupplyItemBasics(executor: Executor): SupplyItemRecord[] {
  return executor
    .select({
      id: supplyItems.id,
      name: supplyItems.name,
      unit: supplyItems.unit,
      lowStockThreshold: supplyItems.lowStockThreshold,
      isActive: supplyItems.isActive,
    })
    .from(supplyItems)
    .orderBy(sql`${supplyItems.name} COLLATE NOCASE`, asc(supplyItems.id))
    .all();
}

/** Which movement, if any, already carries this client-made key (FR-25 replay). */
export function findSupplyMovementKey(
  executor: Executor,
  idempotencyKey: string,
): { id: number; stockLocation: string; supplyItemId: string } | null {
  const row = executor
    .select({
      id: supplyStockMovements.id,
      stockLocation: supplyStockMovements.stockLocation,
      supplyItemId: supplyStockMovements.supplyItemId,
    })
    .from(supplyStockMovements)
    .where(eq(supplyStockMovements.idempotencyKey, idempotencyKey))
    .get();
  return row ?? null;
}

type BalanceRow = {
  stock_location: string;
  branch_id: string | null;
  branch_name: string | null;
  branch_code: string | null;
  supply_item_id: string;
  name: string;
  unit: SupplyUnit;
  quantity_on_hand: number;
  low_stock_threshold: number;
  is_active: number;
  is_low_stock: number;
};

export type SupplyBalanceRow = {
  stockLocation: string;
  branchId: string | null;
  branchName: string | null;
  branchCode: string | null;
  supplyItemId: string;
  name: string;
  unit: SupplyUnit;
  quantityOnHand: number;
  lowStockThreshold: number;
  isActive: boolean;
  isLowStock: boolean;
};

function toBalanceRow(row: BalanceRow): SupplyBalanceRow {
  return {
    stockLocation: row.stock_location,
    branchId: row.branch_id,
    branchName: row.branch_name,
    branchCode: row.branch_code,
    supplyItemId: row.supply_item_id,
    name: row.name,
    unit: row.unit,
    quantityOnHand: row.quantity_on_hand,
    lowStockThreshold: row.low_stock_threshold,
    isActive: row.is_active === 1,
    isLowStock: row.is_low_stock === 1,
  };
}

/**
 * Rule S: the location predicate is built here, from the scope, never by a caller. The
 * central store is `stock_location = 'central'`; a branch is matched on `branch_id`, which is
 * the column that carries the foreign key (ADR 0008).
 */
function locationFilter(scope: SupplyStockScope): SQL {
  const parts: SQL[] = [];
  if (scope.includeCentral) {
    parts.push(sql`supply_stock.stock_location = ${CENTRAL_LOCATION}`);
  }
  if (scope.branches !== 'none') {
    const ids = scopeBranchIds(scope.branches);
    parts.push(
      ids === null
        ? sql`supply_stock.branch_id IS NOT NULL`
        : sql`supply_stock.branch_id IN (${sql.join(
            ids.map((id) => sql`${id}`),
            sql`, `,
          )})`,
    );
  }
  if (parts.length === 0) {
    return sql`1 = 0`;
  }
  return sql`(${sql.join(parts, sql` OR `)})`;
}

/** Low stock first, then the lowest quantity, then the item name, then the location (FR-26). */
export function listSupplyBalances(
  executor: Executor,
  scope: SupplyStockScope,
): SupplyBalanceRow[] {
  return executor
    .all<BalanceRow>(
      sql`
    SELECT supply_stock.stock_location, supply_stock.branch_id,
           branches.name AS branch_name, branches.code AS branch_code,
           supply_stock.supply_item_id, supply_items.name, supply_items.unit,
           supply_stock.quantity_on_hand, supply_items.low_stock_threshold,
           supply_items.is_active,
           supply_stock.quantity_on_hand <= supply_items.low_stock_threshold AS is_low_stock
      FROM supply_stock
      JOIN supply_items ON supply_items.id = supply_stock.supply_item_id
      LEFT JOIN branches ON branches.id = supply_stock.branch_id
     WHERE ${locationFilter(scope)}
     ORDER BY is_low_stock DESC, supply_stock.quantity_on_hand ASC,
              supply_items.name COLLATE NOCASE ASC, supply_stock.branch_id IS NOT NULL ASC,
              branches.code ASC
  `,
    )
    .map(toBalanceRow);
}

type MovementRow = {
  id: number;
  stock_location: string;
  supply_item_id: string;
  type: SupplyMovementType;
  quantity_delta: number;
  reason: AdjustmentReason | null;
  distribution_id: string | null;
  user_role: Role;
  user_display_name: string;
  created_at: number;
  balance_after: number;
};

export type SupplyMovementRecord = {
  id: number;
  stockLocation: string;
  supplyItemId: string;
  type: SupplyMovementType;
  quantityDelta: number;
  reason: AdjustmentReason | null;
  distributionId: string | null;
  user: { role: Role; displayName: string };
  createdAt: Date;
  balanceAfter: number;
};

function toMovementRecord(row: MovementRow): SupplyMovementRecord {
  return {
    id: row.id,
    stockLocation: row.stock_location,
    supplyItemId: row.supply_item_id,
    type: row.type,
    quantityDelta: row.quantity_delta,
    reason: row.reason,
    distributionId: row.distribution_id,
    user: { role: row.user_role, displayName: row.user_display_name },
    createdAt: new Date(row.created_at),
    balanceAfter: row.balance_after,
  };
}

/**
 * One (location, item) ledger with its running balance, computed at read time and not stored.
 * The window must see the whole ledger of that pair before any page is applied, so it sits in
 * a subquery.
 */
function selectSupplyLedger(
  executor: Executor,
  location: StockLocation,
  supplyItemId: string,
  tail: SQL,
): SupplyMovementRecord[] {
  return executor
    .all<MovementRow>(
      sql`
    SELECT ledger.*, users.role AS user_role, users.display_name AS user_display_name
    FROM (
      SELECT id, stock_location, supply_item_id, type, quantity_delta, reason, distribution_id,
             user_id, created_at,
             SUM(quantity_delta) OVER (PARTITION BY stock_location, supply_item_id ORDER BY id)
               AS balance_after
      FROM supply_stock_movements
      WHERE stock_location = ${locationKey(location)} AND supply_item_id = ${supplyItemId}
    ) AS ledger
    JOIN users ON users.id = ledger.user_id
    ${tail}
  `,
    )
    .map(toMovementRecord);
}

/** Newest first (FR-26). */
export function listSupplyMovements(
  executor: Executor,
  location: StockLocation,
  supplyItemId: string,
  page: { limit: number; offset: number },
): SupplyMovementRecord[] {
  return selectSupplyLedger(
    executor,
    location,
    supplyItemId,
    sql`ORDER BY ledger.id DESC LIMIT ${page.limit} OFFSET ${page.offset}`,
  );
}

export function findSupplyMovement(
  executor: Executor,
  location: StockLocation,
  supplyItemId: string,
  movementId: number,
): SupplyMovementRecord | null {
  return (
    selectSupplyLedger(executor, location, supplyItemId, sql`WHERE ledger.id = ${movementId}`)[0] ??
    null
  );
}

export function countSupplyMovements(
  executor: Executor,
  location: StockLocation,
  supplyItemId: string,
): number {
  return (
    executor
      .select({ total: count() })
      .from(supplyStockMovements)
      .where(
        and(
          eq(supplyStockMovements.stockLocation, locationKey(location)),
          eq(supplyStockMovements.supplyItemId, supplyItemId),
        ),
      )
      .get()?.total ?? 0
  );
}

/* -------------------------------------------------------------------------- */
/* Distributions                                                              */
/* -------------------------------------------------------------------------- */

export type NewDistribution = {
  id: string;
  direction: DistributionDirection;
  branchId: string;
  createdById: string;
  lines: { supplyItemId: string; quantity: number }[];
};

/** The record and its lines; the two movements per line are appended by the service. */
export function insertDistribution(tx: Executor, input: NewDistribution, now: Date): void {
  tx.insert(distributions)
    .values({
      id: input.id,
      direction: input.direction,
      branchId: input.branchId,
      createdById: input.createdById,
      createdAt: now,
    })
    .run();
  tx.insert(distributionLines)
    .values(
      input.lines.map((line) => ({
        distributionId: input.id,
        supplyItemId: line.supplyItemId,
        quantity: line.quantity,
        createdAt: now,
      })),
    )
    .run();
}

export type DistributionRecord = {
  id: string;
  direction: DistributionDirection;
  branchId: string;
  branchName: string;
  branchCode: string;
  createdBy: { role: Role; displayName: string };
  createdAt: Date;
  lines: { supplyItemId: string; name: string; unit: SupplyUnit; quantity: number }[];
};

/** Rule S: the branch predicate comes from the scope, so another branch's is `null`. */
export function findDistribution(
  executor: Executor,
  scope: SupplyStockScope,
  distributionId: string,
): DistributionRecord | null {
  const head = executor
    .select({
      id: distributions.id,
      direction: distributions.direction,
      branchId: distributions.branchId,
      branchName: branches.name,
      branchCode: branches.code,
      role: users.role,
      displayName: users.displayName,
      createdAt: distributions.createdAt,
    })
    .from(distributions)
    .innerJoin(branches, eq(branches.id, distributions.branchId))
    .innerJoin(users, eq(users.id, distributions.createdById))
    .where(eq(distributions.id, distributionId))
    .get();
  if (!head) {
    return null;
  }
  // A distribution belongs to the branch at its far end; the near end is always central.
  if (!supplyScopeAdmitsBranch(scope, head.branchId)) {
    return null;
  }
  const lines = executor
    .select({
      supplyItemId: distributionLines.supplyItemId,
      name: supplyItems.name,
      unit: supplyItems.unit,
      quantity: distributionLines.quantity,
    })
    .from(distributionLines)
    .innerJoin(supplyItems, eq(supplyItems.id, distributionLines.supplyItemId))
    .where(eq(distributionLines.distributionId, distributionId))
    .orderBy(sql`${supplyItems.name} COLLATE NOCASE`, asc(distributionLines.id))
    .all();
  return {
    id: head.id,
    direction: head.direction,
    branchId: head.branchId,
    branchName: head.branchName,
    branchCode: head.branchCode,
    createdBy: { role: head.role, displayName: head.displayName },
    createdAt: head.createdAt,
    lines,
  };
}

/** Whether the scope's branch half admits this branch; the central half is not involved. */
function supplyScopeAdmitsBranch(scope: SupplyStockScope, branchId: string): boolean {
  if (scope.branches === 'none') {
    // The central store alone: both ends of every distribution touch it.
    return scope.includeCentral;
  }
  const ids = scopeBranchIds(scope.branches);
  return ids === null || ids.includes(branchId);
}
