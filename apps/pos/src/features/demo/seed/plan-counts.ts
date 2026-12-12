import type { AdjustmentReason, StockCountDecision, StockCountStatus } from '@/domain/stock';
import { businessDateBounds, HOUR_MS, type BusinessDate } from '@/domain/time';
import { createRandom, deterministicUuid } from './random';
import { SEED_TRACKED_PRODUCTS } from './catalog';

/**
 * DEMO DATA. The daily counts of FR-47, planned in two steps because a count's
 * `recorded_quantity` must be the branch's true balance at the moment it was counted:
 *
 * 1. `planStockCounts` decides, without looking at any balance, which branch counted which
 *    products on which date, which lines differ, and what the owner decided. The confirmed
 *    differences become ordinary adjustment events, so the product ledger is solved around
 *    them exactly as it is around the seeded damage and loss.
 * 2. `fillCountQuantities` runs after the ledger is built and reads the balance just before
 *    each count's instant out of the finished movement list, which is what makes the stored
 *    `recorded_quantity`, `counted_quantity` and `variance` agree with the ledger instead of
 *    merely looking plausible.
 */
export type SeedCountLine = {
  productId: string;
  countedQuantity: number;
  recordedQuantity: number;
  variance: number;
  decision: StockCountDecision;
  /** True when the decision produced one adjustment movement (invariant of the CHECK). */
  hasMovement: boolean;
};

export type SeedStockCount = {
  id: string;
  branchId: string;
  businessDate: BusinessDate;
  status: StockCountStatus;
  submittedById: string;
  submittedAt: number;
  settledById: string | null;
  settledAt: number | null;
  lines: SeedCountLine[];
};

/** A planned difference, before any balance is known. */
type PlannedVariance = {
  productId: string;
  delta: number;
  decision: Extract<StockCountDecision, 'confirmed' | 'rejected'> | 'pending';
};

export type CountPlan = {
  counts: SeedStockCount[];
  /** The adjustment the owner's confirmation produced, as a ledger event. */
  events: {
    branchId: string;
    productId: string;
    stockCountId: string;
    quantityDelta: number;
    reason: AdjustmentReason;
    userId: string;
    createdAt: number;
  }[];
};

/** Counted after closing, 22.00 WIB, so the day's sales are all in the ledger first. */
const COUNT_HOUR = 22;
/** One count every third business date keeps sixty days plausible without flooding the log. */
const COUNT_EVERY = 3;
const PRODUCTS_PER_COUNT = 6;

export function planStockCounts(input: {
  /** Complete business dates, oldest first, today last. */
  dates: BusinessDate[];
  today: BusinessDate;
  now: number;
  ownerId: string;
  branches: { id: string; code: string; openUntil: number }[];
  staffByBranchId: Map<string, string>;
  /** Branches whose count for today is left waiting for the owner (FR-47, flow 2 2b). */
  pendingBranchCodes: string[];
}): CountPlan {
  const counts: SeedStockCount[] = [];
  const events: CountPlan['events'] = [];

  for (const branch of input.branches) {
    const staffId = input.staffByBranchId.get(branch.id);
    if (!staffId) {
      continue;
    }
    for (const [index, businessDate] of input.dates.entries()) {
      const isToday = businessDate === input.today;
      const isPendingToday = isToday && input.pendingBranchCodes.includes(branch.code);
      if (!isPendingToday && (index % COUNT_EVERY !== 0 || isToday)) {
        continue;
      }
      const dayStart = businessDateBounds(businessDate).start.getTime();
      /**
       * A quarter of an hour before the seed's own instant, or 22.00 WIB, whichever is
       * earlier. `input.now` is the **reset boundary**, not the wall clock, so at the 00.00
       * WIB reset it equals `dayStart`: a quarter of an hour earlier is yesterday, the row
       * is refused by the guard below, and the demo has no pending count for the first hour
       * of every business date. That is the business date genuinely having no history yet —
       * the shop opens at 07.00 — and not something the seed should invent around.
       */
      const submittedAt = isPendingToday
        ? Math.min(input.now - 15 * 60_000, dayStart + COUNT_HOUR * HOUR_MS)
        : dayStart + COUNT_HOUR * HOUR_MS;
      if (submittedAt > Math.min(branch.openUntil, input.now) || submittedAt <= dayStart) {
        continue;
      }

      const random = createRandom(`count:${branch.code}:${businessDate}`);
      // One draw per product, then a sort on it: a comparator that calls `next()` would not
      // be a consistent ordering and the seed would stop being reproducible.
      const products = SEED_TRACKED_PRODUCTS.map((product) => ({ product, order: random.next() }))
        .sort((a, b) => a.order - b.order)
        .slice(0, PRODUCTS_PER_COUNT)
        .map((entry) => entry.product);
      const variances: PlannedVariance[] = products.flatMap((product) => {
        if (random.next() >= 0.35) {
          return [];
        }
        const delta = random.pick([-2, -1, 1, 2]);
        const decision = isPendingToday
          ? ('pending' as const)
          : random.next() < 0.75
            ? ('confirmed' as const)
            : ('rejected' as const);
        return [{ productId: product.id, delta, decision }];
      });

      const id = deterministicUuid(`count:${branch.code}:${businessDate}`);
      // An hour after the count, so the adjustment still falls on the counted business date.
      const settledAt = isPendingToday ? null : submittedAt + HOUR_MS;
      counts.push({
        id,
        branchId: branch.id,
        businessDate,
        status: isPendingToday ? 'pending' : 'settled',
        submittedById: staffId,
        submittedAt,
        settledById: isPendingToday ? null : input.ownerId,
        settledAt,
        lines: products.map((product) => {
          const planned = variances.find((variance) => variance.productId === product.id);
          const decision: StockCountDecision = isPendingToday
            ? 'pending'
            : planned === undefined
              ? 'confirmed'
              : planned.decision === 'pending'
                ? 'confirmed'
                : planned.decision;
          return {
            productId: product.id,
            // Filled in by `fillCountQuantities`, once the ledger exists.
            countedQuantity: 0,
            recordedQuantity: 0,
            variance: planned?.delta ?? 0,
            decision,
            hasMovement: decision === 'confirmed' && planned !== undefined,
          };
        }),
      });

      for (const variance of variances) {
        if (variance.decision !== 'confirmed') {
          continue;
        }
        events.push({
          branchId: branch.id,
          productId: variance.productId,
          stockCountId: id,
          quantityDelta: variance.delta,
          reason: 'stock_count',
          userId: input.ownerId,
          createdAt: settledAt ?? submittedAt,
        });
      }
    }
  }

  return { counts, events };
}

/**
 * Step 2: the balance each line was counted against, read out of the finished ledger. A
 * count whose line would need a negative counted quantity has that line's difference dropped
 * to zero, which keeps `counted_quantity >= 0` true without inventing a figure.
 */
export function fillCountQuantities(
  counts: SeedStockCount[],
  movements: { branchId: string; productId: string; quantityDelta: number; createdAt: number }[],
): SeedStockCount[] {
  const byPair = new Map<string, { quantityDelta: number; createdAt: number }[]>();
  for (const movement of movements) {
    const pair = `${movement.branchId}|${movement.productId}`;
    const list = byPair.get(pair);
    if (list) {
      list.push(movement);
    } else {
      byPair.set(pair, [movement]);
    }
  }

  return counts.map((count) => ({
    ...count,
    lines: count.lines.map((line) => {
      const list = byPair.get(`${count.branchId}|${line.productId}`) ?? [];
      const recordedQuantity = list
        .filter((movement) => movement.createdAt < count.submittedAt)
        .reduce((sum, movement) => sum + movement.quantityDelta, 0);
      const variance =
        recordedQuantity + line.variance < 0 || recordedQuantity + line.variance > 9_999
          ? 0
          : line.variance;
      return {
        ...line,
        recordedQuantity,
        countedQuantity: recordedQuantity + variance,
        variance,
        // A line whose difference was dropped carries no movement, which is what the
        // `stock_count_lines_movement_check` CHECK demands.
        hasMovement: line.hasMovement && variance !== 0,
      };
    }),
  }));
}
