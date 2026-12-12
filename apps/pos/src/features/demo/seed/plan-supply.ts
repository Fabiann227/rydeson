import { DAY_MS, HOUR_MS } from '@/domain/time';
import { CENTRAL_LOCATION, type SupplyMovementType } from '@/domain/supply';
import type { AdjustmentReason } from '@/domain/stock';
import { createRandom } from './random';
import { deterministicUuid } from './random';
import { SEED_DISTRIBUTABLE_ITEMS, SEED_SUPPLY_ITEMS } from './supplies';

/**
 * DEMO DATA. The supply ledger, built **forwards** from zero: a central delivery, a weekly
 * distribution to each open branch, and the branch's own usage as an adjustment — because
 * FR-44 is explicit that a sale never consumes ingredient stock, so an adjustment is the only
 * honest way a branch's ingredients go down in this product.
 *
 * Forwards rather than backwards (the product ledger solves its stock-ins backwards from a
 * target): a supply balance has no per-pair target to hit, and every movement here is known
 * in advance, so the running balance is simply carried along. Invariant S therefore holds by
 * construction, and `findSupplyStockMismatches` proves it on every reset.
 */
export type SeedSupplyMovement = {
  stockLocation: string;
  branchId: string | null;
  supplyItemId: string;
  type: SupplyMovementType;
  quantityDelta: number;
  reason: AdjustmentReason | null;
  distributionId: string | null;
  userId: string;
  createdAt: number;
};

export type SeedDistribution = {
  id: string;
  direction: 'to_branch' | 'to_central';
  branchId: string;
  createdById: string;
  createdAt: number;
  lines: { supplyItemId: string; quantity: number }[];
};

export type SupplyPlan = {
  movements: SeedSupplyMovement[];
  distributions: SeedDistribution[];
  /** One row per (location, item) pair, at the balance the ledger lands on. */
  balances: {
    stockLocation: string;
    branchId: string | null;
    supplyItemId: string;
    quantityOnHand: number;
  }[];
};

export type SupplyBranch = { id: string; code: string; openUntil: number };

/** The most a branch may hold of one item in the seed (see `supplies.ts`, rule 1). */
const MAX_SEEDED_BRANCH_BALANCE = 999;

const centralKey = CENTRAL_LOCATION;

/** Monday 06.00 WIB deliveries into the central store, plus one at the window's start. */
function deliveryTimes(windowStart: number, until: number): number[] {
  const times = [windowStart];
  for (let dayStart = windowStart + DAY_MS; dayStart <= until; dayStart += DAY_MS) {
    const isMonday = new Date(dayStart + 12 * HOUR_MS).getUTCDay() === 1;
    if (isMonday) {
      times.push(dayStart + 6 * HOUR_MS);
    }
  }
  return times.filter((at) => at <= until);
}

/**
 * The whole supply history for the window. `ownerId` records every central movement and every
 * distribution; a branch's usage adjustment is recorded against the branch's own account,
 * which is how the ledger shows who touched what.
 */
export function planSupply(input: {
  windowStart: number;
  now: number;
  ownerId: string;
  branches: SupplyBranch[];
  staffByBranchId: Map<string, string>;
}): SupplyPlan {
  const movements: SeedSupplyMovement[] = [];
  const distributions: SeedDistribution[] = [];
  /** Running balance per `${location}|${itemId}`. */
  const balance = new Map<string, number>();
  const key = (location: string, itemId: string) => `${location}|${itemId}`;

  for (const item of SEED_SUPPLY_ITEMS) {
    balance.set(key(centralKey, item.id), 0);
    for (const branch of input.branches) {
      balance.set(key(branch.id, item.id), 0);
    }
  }

  const move = (movement: SeedSupplyMovement) => {
    const current = balance.get(key(movement.stockLocation, movement.supplyItemId)) ?? 0;
    const next = current + movement.quantityDelta;
    if (next < 0) {
      throw new Error(
        `Seeded supply balance would go below zero at ${movement.stockLocation} for ${movement.supplyItemId}`,
      );
    }
    balance.set(key(movement.stockLocation, movement.supplyItemId), next);
    movements.push(movement);
  };

  const deliveries = deliveryTimes(input.windowStart, input.now);
  for (const [week, deliveryAt] of deliveries.entries()) {
    // 1. The central store receives what it is short of — a delivery only when it holds
    //    less than one delivery's worth, so the balance stays in a plausible band instead of
    //    climbing for sixty days.
    for (const item of SEED_SUPPLY_ITEMS) {
      if (item.centralDelivery === 0) {
        continue;
      }
      if ((balance.get(key(centralKey, item.id)) ?? 0) >= item.centralDelivery) {
        continue;
      }
      move({
        stockLocation: centralKey,
        branchId: null,
        supplyItemId: item.id,
        type: 'stock_in',
        quantityDelta: item.centralDelivery,
        reason: null,
        distributionId: null,
        userId: input.ownerId,
        createdAt: deliveryAt,
      });
    }

    // 2. Two hours later it sends each open branch its share (FR-46).
    const sentAt = deliveryAt + 2 * HOUR_MS;
    for (const branch of input.branches) {
      if (sentAt > branch.openUntil) {
        continue;
      }
      const random = createRandom(`distribution:${branch.code}:${week}`);
      const chosen = SEED_DISTRIBUTABLE_ITEMS.filter((item) => {
        const held = balance.get(key(branch.id, item.id)) ?? 0;
        // Never push a branch over the seeded ceiling, and skip what it has plenty of.
        return held + item.branchPortion <= MAX_SEEDED_BRANCH_BALANCE && random.next() < 0.7;
      });
      if (chosen.length === 0) {
        continue;
      }
      const distributionId = deterministicUuid(`distribution:${branch.code}:${week}`);
      distributions.push({
        id: distributionId,
        direction: 'to_branch',
        branchId: branch.id,
        createdById: input.ownerId,
        createdAt: sentAt,
        lines: chosen.map((item) => ({ supplyItemId: item.id, quantity: item.branchPortion })),
      });
      for (const item of chosen) {
        move({
          stockLocation: centralKey,
          branchId: null,
          supplyItemId: item.id,
          type: 'distribution_out',
          quantityDelta: -item.branchPortion,
          reason: null,
          distributionId,
          userId: input.ownerId,
          createdAt: sentAt,
        });
        move({
          stockLocation: branch.id,
          branchId: branch.id,
          supplyItemId: item.id,
          type: 'distribution_in',
          quantityDelta: item.branchPortion,
          reason: null,
          distributionId,
          userId: input.ownerId,
          createdAt: sentAt,
        });
      }

      // 3. Five days later the branch records what it used (FR-44: no sale does this).
      const usedAt = sentAt + 5 * DAY_MS;
      if (usedAt > Math.min(branch.openUntil, input.now)) {
        continue;
      }
      const usage = createRandom(`usage:${branch.code}:${week}`);
      for (const item of chosen) {
        const held = balance.get(key(branch.id, item.id)) ?? 0;
        const share = Math.floor((item.branchPortion * usage.integer(55, 90)) / 100);
        const quantity = Math.min(held, share);
        if (quantity <= 0) {
          continue;
        }
        move({
          stockLocation: branch.id,
          branchId: branch.id,
          supplyItemId: item.id,
          type: 'adjustment',
          quantityDelta: -quantity,
          reason: usage.next() < 0.12 ? 'damaged' : 'other',
          distributionId: null,
          userId: input.staffByBranchId.get(branch.id) ?? input.ownerId,
          createdAt: usedAt,
        });
      }
    }
  }

  const balances = [...balance.entries()].map(([pair, quantityOnHand]) => {
    const [stockLocation, supplyItemId] = pair.split('|');
    return {
      stockLocation,
      branchId: stockLocation === centralKey ? null : stockLocation,
      supplyItemId,
      quantityOnHand,
    };
  });

  return {
    movements: movements.sort((a, b) => a.createdAt - b.createdAt),
    distributions,
    balances,
  };
}
