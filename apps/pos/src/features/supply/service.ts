import 'server-only';
import { writeTransaction, type Executor } from '@/db/client';
import { DomainError, validationError, type SupplyShortage } from '@/domain/errors';
import { stockDelta } from '@/domain/stock';
import {
  distributionEnds,
  locationKey,
  MAX_SUPPLY_ON_HAND,
  type StockLocation,
} from '@/domain/supply';
import { appendActivity } from '@/features/activity/repository';
import { findBranch } from '@/features/branches/repository';
import type { Actor } from '@/lib/actor';
import { consumeCap } from '@/lib/caps';
import type { Clock } from '@/lib/clock';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  applySupplyMovement,
  findDistribution,
  findSupplyBalance,
  findSupplyItemBasics,
  findSupplyMovement,
  findSupplyMovementKey,
  insertDistribution,
  type SupplyMovementRecord,
} from './repository';
import {
  distributionReference,
  type DistributionRequest,
  type DistributionView,
  type SupplyEntryResponse,
  type SupplyMovement,
  type SupplyStockEntryRequest,
} from './schema';

export function toSupplyMovement(record: SupplyMovementRecord): SupplyMovement {
  return { ...record, createdAt: record.createdAt.toISOString() };
}

/** The scope a service uses when it has already decided the location itself: everything. */
const EVERY_LOCATION = { includeCentral: true, branches: ALL_BRANCHES } as const;

function locationOf(stockLocation: string): StockLocation {
  return stockLocation === 'central'
    ? { kind: 'central' }
    : { kind: 'branch', branchId: stockLocation };
}

function readEntry(tx: Executor, location: StockLocation, itemId: string, movementId: number) {
  const record = findSupplyMovement(tx, location, itemId, movementId);
  if (!record) {
    throw new Error('The supply movement that was just written could not be read back');
  }
  // The balance right after this movement, so a replay returns the body of the original even
  // if the location has moved since.
  return { movement: toSupplyMovement(record), quantityOnHand: record.balanceAfter };
}

/** A location that must exist and accept new records: the central store always does. */
function assertLocationUsable(tx: Executor, location: StockLocation): void {
  if (location.kind === 'central') {
    return;
  }
  const branch = findBranch(tx, ALL_BRANCHES, location.branchId);
  if (!branch) {
    throw new DomainError('not_found');
  }
  if (!branch.isActive) {
    throw new DomainError('branch_inactive');
  }
}

/**
 * FR-25, the supply half: a stock-in or an adjustment for one item at the central store or at
 * one branch, in one transaction. The client's `id` is the idempotency key, so the same entry
 * sent twice is recorded once; a replay is answered even when the cap is full.
 */
export function recordSupplyStockEntry(
  input: SupplyStockEntryRequest,
  actor: Actor,
  clock: Clock,
): { entry: SupplyEntryResponse; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findSupplyMovementKey(tx, input.id);
    if (existing) {
      return {
        entry: readEntry(
          tx,
          locationOf(existing.stockLocation),
          existing.supplyItemId,
          existing.id,
        ),
        replayed: true,
      };
    }

    const now = clock.now();
    consumeCap(tx, 'stock_entries', now);
    const location: StockLocation = input.location;
    assertLocationUsable(tx, location);

    const item = findSupplyItemBasics(tx, input.supplyItemId);
    if (!item) {
      throw validationError({ supplyItemId: 'not_found' });
    }

    const quantityDelta = stockDelta(input);
    const available = findSupplyBalance(tx, location, item.id);
    if (available === null) {
      // Every (location, item) pair has a balance row from creation; a missing one is a bug.
      throw new Error(`No supply_stock row for ${locationKey(location)} and item ${item.id}`);
    }
    if (available + quantityDelta > MAX_SUPPLY_ON_HAND) {
      throw validationError({ quantity: 'supply_above_maximum' });
    }

    const outcome = applySupplyMovement(tx, {
      location,
      supplyItemId: item.id,
      type: input.type,
      quantityDelta,
      reason: input.type === 'adjustment' ? input.reason : null,
      distributionId: null,
      userId: actor.userId,
      idempotencyKey: input.id,
      now,
    });
    if (!outcome.applied) {
      throw new DomainError('insufficient_stock', {
        details: {
          kind: 'adjustment_below_zero',
          name: item.name,
          available: outcome.available ?? 0,
        },
      });
    }
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: location.kind === 'branch' ? location.branchId : null,
      action: input.type === 'stock_in' ? 'supply_stock_in_recorded' : 'supply_stock_adjusted',
      recordKind: 'supply_stock_movement',
      recordId: String(outcome.movementId),
      now,
    });
    return { entry: readEntry(tx, location, item.id, outcome.movementId), replayed: false };
  });
}

function toDistributionView(record: NonNullable<ReturnType<typeof findDistribution>>) {
  const view: DistributionView = {
    id: record.id,
    reference: distributionReference(record.id),
    direction: record.direction,
    branchId: record.branchId,
    branchName: record.branchName,
    branchCode: record.branchCode,
    createdBy: record.createdBy,
    createdAt: record.createdAt.toISOString(),
    lines: record.lines,
    itemCount: record.lines.length,
  };
  return view;
}

/**
 * FR-46: one distribution between the central store and one branch, in either direction, as
 * one transaction. Per line: a guarded decrement at the source and an increment at the
 * destination, both carrying `distribution_id`, so the two ledgers always sum to the same
 * total before and after.
 *
 * A line above the source balance rolls the whole request back and moves nothing: every
 * failing line is collected first, so the message can name all of them at once.
 */
export function createDistribution(
  input: DistributionRequest,
  actor: Actor,
  clock: Clock,
): { distribution: DistributionView; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findDistribution(tx, EVERY_LOCATION, input.id);
    if (existing) {
      return { distribution: toDistributionView(existing), replayed: true };
    }

    const now = clock.now();
    const branch = findBranch(tx, ALL_BRANCHES, input.branchId);
    if (!branch) {
      throw new DomainError('not_found');
    }
    if (!branch.isActive) {
      throw new DomainError('branch_inactive');
    }

    const fields: Record<string, string> = {};
    const seen = new Set<string>();
    input.lines.forEach((line, index) => {
      if (seen.has(line.supplyItemId)) {
        fields[`lines.${index}.supplyItemId`] = 'duplicate';
      }
      seen.add(line.supplyItemId);
      const item = findSupplyItemBasics(tx, line.supplyItemId);
      if (!item) {
        fields[`lines.${index}.supplyItemId`] = 'not_found';
      } else if (!item.isActive) {
        fields[`lines.${index}.supplyItemId`] = 'item_inactive';
      }
    });
    if (Object.keys(fields).length > 0) {
      throw validationError(fields);
    }

    const { from, to } = distributionEnds(input.direction, input.branchId);
    // Each line consumes one stock entry of the cap (architecture 10.3), counted before any
    // movement so a refusal moves nothing.
    for (let line = 0; line < input.lines.length; line += 1) {
      consumeCap(tx, 'stock_entries', now);
    }
    insertDistribution(
      tx,
      {
        id: input.id,
        direction: input.direction,
        branchId: input.branchId,
        createdById: actor.userId,
        lines: input.lines,
      },
      now,
    );

    const shortages: SupplyShortage[] = [];
    for (const line of input.lines) {
      const item = findSupplyItemBasics(tx, line.supplyItemId);
      if (!item) {
        throw new Error(`Supply item ${line.supplyItemId} vanished inside the transaction`);
      }
      const out = applySupplyMovement(tx, {
        location: from,
        supplyItemId: line.supplyItemId,
        type: 'distribution_out',
        quantityDelta: -line.quantity,
        reason: null,
        distributionId: input.id,
        userId: actor.userId,
        idempotencyKey: null,
        now,
      });
      if (!out.applied) {
        shortages.push({
          supplyItemId: line.supplyItemId,
          name: item.name,
          available: out.available ?? 0,
        });
        continue;
      }
      const into = applySupplyMovement(tx, {
        location: to,
        supplyItemId: line.supplyItemId,
        type: 'distribution_in',
        quantityDelta: line.quantity,
        reason: null,
        distributionId: input.id,
        userId: actor.userId,
        idempotencyKey: null,
        now,
      });
      if (!into.applied) {
        throw new Error(`No supply_stock row at ${locationKey(to)} for item ${line.supplyItemId}`);
      }
      if (into.quantityOnHand > MAX_SUPPLY_ON_HAND) {
        throw validationError({ lines: 'supply_above_maximum' });
      }
    }
    if (shortages.length > 0) {
      // Rolls back the distribution, its lines and every movement already applied.
      throw new DomainError('insufficient_stock', {
        details: { kind: 'supply_shortage', shortages },
      });
    }

    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: input.branchId,
      action: 'distribution_created',
      recordKind: 'distribution',
      recordId: input.id,
      now,
    });

    const stored = findDistribution(tx, EVERY_LOCATION, input.id);
    if (!stored) {
      throw new Error('The distribution that was just written could not be read back');
    }
    return { distribution: toDistributionView(stored), replayed: false };
  });
}
