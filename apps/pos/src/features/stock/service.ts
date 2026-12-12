import 'server-only';
import { writeTransaction, type Executor } from '@/db/client';
import { DomainError, validationError } from '@/domain/errors';
import { isVarianceTooLarge, MAX_STOCK_ON_HAND, stockDelta } from '@/domain/stock';
import { businessDateOf } from '@/domain/time';
import { appendActivity } from '@/features/activity/repository';
import { findBranch } from '@/features/branches/repository';
import type { Actor } from '@/lib/actor';
import { consumeCap } from '@/lib/caps';
import type { Clock } from '@/lib/clock';
import { ALL_BRANCHES, type BranchScope } from '@/lib/scope';
import {
  applyProductMovement,
  findBalance,
  findMovement,
  findPendingCountId,
  findStockCount,
  findMovementKey,
  findStockProduct,
  insertStockCount,
  listCountableProducts,
  setCountLineDecision,
  settleStockCount,
  type MovementRecord,
  type StockCountRecord,
} from './repository';
import type {
  CountDecisionRequest,
  CountDecisionResponse,
  DailyCountRequest,
  DailyCountResponse,
  ProductStockEntryRequest,
  StockCountLineView,
  StockCountView,
  StockEntryResponse,
  StockMovement,
} from './schema';

export function toStockMovement(record: MovementRecord): StockMovement {
  return { ...record, createdAt: record.createdAt.toISOString() };
}

function readEntry(
  tx: Executor,
  branchId: string,
  productId: string,
  movementId: number,
): StockEntryResponse {
  const record = findMovement(tx, branchId, productId, movementId);
  if (!record) {
    throw new Error('The stock movement that was just written could not be read back');
  }
  // The balance right after this movement, so a replay returns the same body as the original
  // even if stock has moved since.
  return { movement: toStockMovement(record), quantityOnHand: record.balanceAfter };
}

/**
 * FR-25: a stock-in or an adjustment for one tracked product at one branch, in one
 * transaction. The client's `id` is the idempotency key: the same key again returns the
 * stored entry. A replay is answered even when the cap is reached; only new entries count.
 */
export function recordProductStockEntry(
  input: ProductStockEntryRequest,
  branchId: string,
  actor: Actor,
  clock: Clock,
): { entry: StockEntryResponse; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findMovementKey(tx, input.id);
    if (existing) {
      return {
        entry: readEntry(tx, existing.branchId, existing.productId, existing.id),
        replayed: true,
      };
    }

    const now = clock.now();
    consumeCap(tx, 'stock_entries', now);

    const branch = findBranch(tx, ALL_BRANCHES, branchId);
    if (!branch) {
      throw new DomainError('not_found');
    }
    if (!branch.isActive) {
      throw new DomainError('branch_inactive');
    }

    const product = findStockProduct(tx, input.productId);
    if (!product) {
      throw validationError({ productId: 'not_found' });
    }
    if (!product.trackStock) {
      throw validationError({ productId: 'not_tracked' });
    }

    const quantityDelta = stockDelta(input);
    const available = findBalance(tx, branchId, input.productId);
    if (available === null) {
      // A tracked product always has a balance row at every branch; a missing one is a bug,
      // not a visitor's mistake.
      throw new Error(`No product_stock row for branch ${branchId} and product ${product.id}`);
    }
    if (available + quantityDelta > MAX_STOCK_ON_HAND) {
      throw validationError({ quantity: 'stock_above_maximum' });
    }

    const outcome = applyProductMovement(tx, {
      branchId,
      productId: product.id,
      type: input.type,
      quantityDelta,
      reason: input.type === 'adjustment' ? input.reason : null,
      saleId: null,
      stockCountId: null,
      userId: actor.userId,
      idempotencyKey: input.id,
      now,
    });
    if (!outcome.applied) {
      throw new DomainError('insufficient_stock', {
        details: {
          kind: 'adjustment_below_zero',
          name: product.name,
          available: outcome.available ?? 0,
        },
      });
    }
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId,
      action: input.type === 'stock_in' ? 'stock_in_recorded' : 'stock_adjusted',
      recordKind: 'product_stock_movement',
      recordId: String(outcome.movementId),
      now,
    });
    return { entry: readEntry(tx, branchId, product.id, outcome.movementId), replayed: false };
  });
}

/* -------------------------------------------------------------------------- */
/* The daily count (FR-47)                                                    */
/* -------------------------------------------------------------------------- */

export function toStockCountView(record: StockCountRecord): StockCountView {
  const lines: StockCountLineView[] = record.lines.map((line) => ({
    productId: line.productId,
    sku: line.sku,
    name: line.name,
    countedQuantity: line.countedQuantity,
    recordedQuantity: line.recordedQuantity,
    variance: line.variance,
    decision: line.decision,
  }));
  return {
    id: record.id,
    branchId: record.branchId,
    branchName: record.branchName,
    branchCode: record.branchCode,
    businessDate: record.businessDate,
    status: record.status,
    submittedBy: record.submittedBy,
    submittedAt: record.submittedAt.toISOString(),
    settledBy: record.settledBy,
    settledAt: record.settledAt?.toISOString() ?? null,
    lines,
    varianceCount: lines.filter((line) => line.variance !== 0).length,
    confirmedCount: lines.filter((line) => line.decision === 'confirmed' && line.variance !== 0)
      .length,
    rejectedCount: lines.filter((line) => line.decision === 'rejected').length,
  };
}

function readCount(tx: Executor, scope: BranchScope, stockCountId: string): StockCountView {
  const record = findStockCount(tx, scope, stockCountId);
  if (!record) {
    throw new Error('The stock count that was just written could not be read back');
  }
  return toStockCountView(record);
}

/**
 * FR-47: the branch submits one count per business date. **No balance moves**: each line
 * records the counted quantity beside the quantity recorded at that moment, and a line whose
 * two figures differ becomes a variance waiting for the owner.
 *
 * The client's `id` is the record's id, so a resend after a lost answer returns the stored
 * count rather than opening a second one. A count still waiting for the owner refuses a new
 * one for the same date (`409 count_already_open`, flow 2 2b).
 */
export function submitDailyCount(
  input: DailyCountRequest,
  branchId: string,
  actor: Actor,
  clock: Clock,
): { count: DailyCountResponse; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findStockCount(tx, { kind: 'one', branchId }, input.id);
    if (existing) {
      const view = toStockCountView(existing);
      return {
        count: { count: view, variances: view.lines.filter((line) => line.variance !== 0) },
        replayed: true,
      };
    }

    const now = clock.now();
    const businessDate = businessDateOf(now);
    const branch = findBranch(tx, ALL_BRANCHES, branchId);
    if (!branch) {
      throw new DomainError('not_found');
    }
    if (!branch.isActive) {
      throw new DomainError('branch_inactive');
    }
    if (findPendingCountId(tx, branchId, businessDate) !== null) {
      throw new DomainError('count_already_open');
    }
    consumeCap(tx, 'stock_counts', now);

    const countable = new Map(
      listCountableProducts(tx, branchId).map((row) => [row.productId, row]),
    );
    const fields: Record<string, string> = {};
    const seen = new Set<string>();
    const lines = input.lines.map((line, index) => {
      const field = `lines.${index}.productId`;
      if (seen.has(line.productId)) {
        fields[field] = 'duplicate';
      }
      seen.add(line.productId);
      const row = countable.get(line.productId);
      if (!row) {
        // Unknown, untracked, or not held at this branch: one answer for all three.
        fields[field] = 'not_found';
        return {
          productId: line.productId,
          countedQuantity: line.countedQuantity,
          recordedQuantity: 0,
        };
      }
      if (isVarianceTooLarge(line.countedQuantity - row.recordedQuantity)) {
        fields[`lines.${index}.countedQuantity`] = 'variance_too_large';
      }
      return {
        productId: line.productId,
        countedQuantity: line.countedQuantity,
        recordedQuantity: row.recordedQuantity,
      };
    });
    if (Object.keys(fields).length > 0) {
      throw validationError(fields);
    }

    insertStockCount(
      tx,
      { id: input.id, branchId, businessDate, submittedById: actor.userId, lines },
      now,
    );
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId,
      action: 'stock_count_submitted',
      recordKind: 'stock_count',
      recordId: input.id,
      now,
    });
    const view = readCount(tx, { kind: 'one', branchId }, input.id);
    return {
      count: { count: view, variances: view.lines.filter((line) => line.variance !== 0) },
      replayed: false,
    };
  });
}

/**
 * FR-47: the owner's decision. A confirmed variance produces exactly one adjustment movement
 * with reason `stock_count`, carrying the count's id, so the movement records both the staff
 * count and the owner's confirmation; a rejected one changes nothing and stays visible to the
 * branch. A line counted as expected carries no movement (`docs/database.md`, rule 6).
 *
 * The whole decision is one transaction: if one confirmed variance can no longer be applied —
 * the balance moved under it since the count was sent — nothing at all is settled.
 */
export function decideStockCount(
  stockCountId: string,
  input: CountDecisionRequest,
  scope: BranchScope,
  actor: Actor,
  clock: Clock,
): CountDecisionResponse {
  return writeTransaction((tx) => {
    const record = findStockCount(tx, scope, stockCountId);
    if (!record) {
      throw new DomainError('not_found');
    }
    if (record.status !== 'pending') {
      throw new DomainError('count_already_settled');
    }

    const variances = record.lines.filter((line) => line.variance !== 0);
    const asked = new Map(
      input.decisions.map((decision) => [decision.productId, decision.decision]),
    );
    const fields: Record<string, string> = {};
    if (asked.size !== input.decisions.length) {
      fields.decisions = 'duplicate';
    }
    if (variances.some((line) => !asked.has(line.productId))) {
      fields.decisions = 'incomplete';
    }
    for (const [productId] of asked) {
      if (!variances.some((line) => line.productId === productId)) {
        fields.decisions = 'not_found';
      }
    }
    if (Object.keys(fields).length > 0) {
      throw validationError(fields);
    }

    const now = clock.now();
    const movements: StockMovement[] = [];
    for (const line of record.lines) {
      if (line.variance === 0) {
        // Counted as expected: confirmed with no movement, so the sheet is complete.
        setCountLineDecision(tx, record.id, line.productId, 'confirmed', null, now);
        continue;
      }
      if (asked.get(line.productId) === 'reject') {
        setCountLineDecision(tx, record.id, line.productId, 'rejected', null, now);
        continue;
      }
      consumeCap(tx, 'stock_entries', now);
      const available = findBalance(tx, record.branchId, line.productId) ?? 0;
      if (available + line.variance > MAX_STOCK_ON_HAND) {
        throw validationError({ decisions: 'stock_above_maximum' });
      }
      const outcome = applyProductMovement(tx, {
        branchId: record.branchId,
        productId: line.productId,
        type: 'adjustment',
        quantityDelta: line.variance,
        reason: 'stock_count',
        saleId: null,
        stockCountId: record.id,
        userId: actor.userId,
        idempotencyKey: null,
        now,
      });
      if (!outcome.applied) {
        throw new DomainError('insufficient_stock', {
          details: {
            kind: 'adjustment_below_zero',
            name: line.name,
            available: outcome.available ?? 0,
          },
        });
      }
      setCountLineDecision(tx, record.id, line.productId, 'confirmed', outcome.movementId, now);
      const movement = findMovement(tx, record.branchId, line.productId, outcome.movementId);
      if (movement) {
        movements.push(toStockMovement(movement));
      }
    }

    if (!settleStockCount(tx, record.id, actor.userId, now)) {
      // Another session settled it between the read and here.
      throw new DomainError('count_already_settled');
    }
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: record.branchId,
      action: 'stock_count_settled',
      recordKind: 'stock_count',
      recordId: record.id,
      now,
    });
    return { count: readCount(tx, scope, record.id), movements };
  });
}
