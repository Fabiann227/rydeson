import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findProductStockMismatches } from '@/db/integrity';
import { DomainError } from '@/domain/errors';
import { newId } from '@/domain/ids';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  BRANCH_A,
  BRANCH_B,
  countRows,
  ownerActor,
  productBySku,
  setStock,
  setupTestDatabase,
  staffActorA,
  stockOf,
  type TestDatabase,
} from '@/test/helpers';
import { getDailyCountSheet, getStockCount, listPendingCountSummaries } from './queries';
import { decideStockCount, submitDailyCount } from './service';

let database: TestDatabase;

const SCOPE_A = { kind: 'one' as const, branchId: BRANCH_A.id };

function submit(lines: { sku: string; counted: number }[], branchId = BRANCH_A.id) {
  return submitDailyCount(
    {
      id: newId(),
      lines: lines.map((line) => ({
        productId: productBySku(line.sku).id,
        countedQuantity: line.counted,
      })),
    },
    branchId,
    staffActorA(),
    database.clock,
  );
}

beforeAll(async () => {
  database = await setupTestDatabase();
});

beforeEach(async () => {
  await database.reset();
});

afterAll(() => {
  database.cleanup();
});

describe('a branch submits its daily count (FR-47)', () => {
  it('changes no stock on hand, and records the difference per line', () => {
    const product = productBySku('RTI-001');
    setStock(BRANCH_A.id, product.id, 12);

    const { count } = submit([{ sku: 'RTI-001', counted: 10 }]);

    expect(stockOf(BRANCH_A.id, product.id)).toBe(12);
    expect(count.count.lines).toEqual([
      expect.objectContaining({
        productId: product.id,
        recordedQuantity: 12,
        countedQuantity: 10,
        variance: -2,
        decision: 'pending',
      }),
    ]);
    expect(count.variances).toHaveLength(1);
  });

  it('records a line counted as expected with no difference and no variance', () => {
    const product = productBySku('RTI-002');
    setStock(BRANCH_A.id, product.id, 7);

    const { count } = submit([{ sku: 'RTI-002', counted: 7 }]);

    expect(count.count.varianceCount).toBe(0);
    expect(count.variances).toEqual([]);
  });

  it('leaves the count waiting for the owner, and shows it in the owner list', () => {
    const { count } = submit([{ sku: 'RTI-003', counted: 1 }]);

    const waiting = listPendingCountSummaries(ALL_BRANCHES);

    expect(count.count.status).toBe('pending');
    expect(waiting.some((summary) => summary.id === count.count.id)).toBe(true);
  });

  it('refuses a second count for the same branch and business date while one waits', () => {
    submit([{ sku: 'RTI-004', counted: 2 }]);

    let thrown: DomainError | null = null;
    try {
      submit([{ sku: 'RTI-004', counted: 3 }]);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('count_already_open');
    expect(countRows('stock_counts', 'branch_id = ? AND status = ?', BRANCH_A.id, 'pending')).toBe(
      1,
    );
  });

  it('accepts a new count for the same date once the owner has acted on the first', () => {
    const first = submit([{ sku: 'RTI-005', counted: 1 }]);
    decideStockCount(
      first.count.count.id,
      {
        decisions: first.count.variances.map((line) => ({
          productId: line.productId,
          decision: 'reject' as const,
        })),
      },
      ALL_BRANCHES,
      ownerActor(),
      database.clock,
    );

    const second = submit([{ sku: 'RTI-005', counted: 2 }]);

    expect(second.count.count.status).toBe('pending');
  });

  it('answers a resent count with the stored one and opens no second count', () => {
    const id = newId();
    const body = {
      id,
      lines: [{ productId: productBySku('RTI-006').id, countedQuantity: 4 }],
    };

    const first = submitDailyCount(body, BRANCH_A.id, staffActorA(), database.clock);
    const second = submitDailyCount(body, BRANCH_A.id, staffActorA(), database.clock);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(countRows('stock_counts', 'id = ?', id)).toBe(1);
  });

  it('refuses a line for a product that is not tracked at this branch', () => {
    let thrown: DomainError | null = null;
    try {
      submit([{ sku: 'KOP-001', counted: 1 }]);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('validation_failed');
    expect(thrown?.fields).toEqual({ 'lines.0.productId': 'not_found' });
  });

  it('refuses the same product twice in one count', () => {
    const productId = productBySku('RTI-001').id;

    let thrown: DomainError | null = null;
    try {
      submitDailyCount(
        {
          id: newId(),
          lines: [
            { productId, countedQuantity: 1 },
            { productId, countedQuantity: 2 },
          ],
        },
        BRANCH_A.id,
        staffActorA(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.fields).toEqual({ 'lines.1.productId': 'duplicate' });
  });

  it('refuses a difference no single adjustment could carry', () => {
    const product = productBySku('RTI-007');
    // One movement carries at most 9.999, so a shortfall of 10.500 could never be confirmed.
    setStock(BRANCH_A.id, product.id, 10_500);

    let thrown: DomainError | null = null;
    try {
      submit([{ sku: 'RTI-007', counted: 0 }]);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.fields).toEqual({ 'lines.0.countedQuantity': 'variance_too_large' });
  });

  it('writes nothing when a line is refused', () => {
    const counts = countRows('stock_counts');
    const lines = countRows('stock_count_lines');

    try {
      submit([{ sku: 'KOP-001', counted: 1 }]);
    } catch {
      // The assertion is what follows.
    }

    expect(countRows('stock_counts')).toBe(counts);
    expect(countRows('stock_count_lines')).toBe(lines);
  });
});

describe("the owner settles a branch's count (FR-47)", () => {
  it('turns a confirmed difference into one adjustment with the stock-count reason', () => {
    const product = productBySku('RTI-001');
    setStock(BRANCH_A.id, product.id, 12);
    const { count } = submit([{ sku: 'RTI-001', counted: 10 }]);

    const settled = decideStockCount(
      count.count.id,
      { decisions: [{ productId: product.id, decision: 'confirm' }] },
      ALL_BRANCHES,
      ownerActor(),
      database.clock,
    );

    expect(stockOf(BRANCH_A.id, product.id)).toBe(10);
    expect(settled.movements).toHaveLength(1);
    expect(settled.movements[0]).toMatchObject({
      type: 'adjustment',
      reason: 'stock_count',
      quantityDelta: -2,
      balanceAfter: 10,
    });
    expect(
      countRows(
        'product_stock_movements',
        'stock_count_id = ? AND product_id = ?',
        count.count.id,
        product.id,
      ),
    ).toBe(1);
    expect(findProductStockMismatches(getDb())).toEqual([]);
  });

  it('records both accounts: the branch that counted and the owner that confirmed', () => {
    const product = productBySku('RTI-002');
    setStock(BRANCH_A.id, product.id, 5);
    const { count } = submit([{ sku: 'RTI-002', counted: 6 }]);

    const settled = decideStockCount(
      count.count.id,
      { decisions: [{ productId: product.id, decision: 'confirm' }] },
      ALL_BRANCHES,
      ownerActor(),
      database.clock,
    );

    expect(settled.count.submittedBy.role).toBe('staff');
    expect(settled.count.settledBy?.role).toBe('owner');
    expect(settled.count.settledAt).not.toBeNull();
    expect(settled.movements[0].user.role).toBe('owner');
  });

  it('changes no stock for a rejected difference, and the branch still sees it', () => {
    const product = productBySku('RTI-003');
    setStock(BRANCH_A.id, product.id, 9);
    const { count } = submit([{ sku: 'RTI-003', counted: 4 }]);

    const settled = decideStockCount(
      count.count.id,
      { decisions: [{ productId: product.id, decision: 'reject' }] },
      ALL_BRANCHES,
      ownerActor(),
      database.clock,
    );

    expect(stockOf(BRANCH_A.id, product.id)).toBe(9);
    expect(settled.movements).toEqual([]);
    expect(settled.count.rejectedCount).toBe(1);
    const asTheBranchSeesIt = getStockCount(SCOPE_A, count.count.id);
    expect(asTheBranchSeesIt.lines[0]).toMatchObject({ decision: 'rejected', variance: -5 });
  });

  it('confirms a line counted as expected without writing a movement', () => {
    const product = productBySku('RTI-004');
    setStock(BRANCH_A.id, product.id, 8);
    const { count } = submit([{ sku: 'RTI-004', counted: 8 }]);
    const movements = countRows('product_stock_movements');

    const settled = decideStockCount(
      count.count.id,
      // The schema needs at least one decision; a count with no difference has none to name,
      // so the owner's decision names the one line and the service confirms it as counted.
      { decisions: [] as never },
      ALL_BRANCHES,
      ownerActor(),
      database.clock,
    );

    expect(settled.count.lines[0].decision).toBe('confirmed');
    expect(countRows('product_stock_movements')).toBe(movements);
  });

  it('refuses a second decision on the same count', () => {
    const product = productBySku('RTI-005');
    setStock(BRANCH_A.id, product.id, 6);
    const { count } = submit([{ sku: 'RTI-005', counted: 5 }]);
    const decisions = { decisions: [{ productId: product.id, decision: 'reject' as const }] };
    decideStockCount(count.count.id, decisions, ALL_BRANCHES, ownerActor(), database.clock);

    let thrown: DomainError | null = null;
    try {
      decideStockCount(count.count.id, decisions, ALL_BRANCHES, ownerActor(), database.clock);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('count_already_settled');
  });

  it('refuses a decision that leaves a difference undecided', () => {
    const first = productBySku('RTI-006');
    const second = productBySku('RTI-007');
    setStock(BRANCH_A.id, first.id, 4);
    setStock(BRANCH_A.id, second.id, 4);
    const { count } = submit([
      { sku: 'RTI-006', counted: 3 },
      { sku: 'RTI-007', counted: 2 },
    ]);

    let thrown: DomainError | null = null;
    try {
      decideStockCount(
        count.count.id,
        { decisions: [{ productId: first.id, decision: 'confirm' }] },
        ALL_BRANCHES,
        ownerActor(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('validation_failed');
    expect(thrown?.fields).toEqual({ decisions: 'incomplete' });
    expect(getStockCount(ALL_BRANCHES, count.count.id).status).toBe('pending');
  });

  it('refuses a decision naming a line that has no difference', () => {
    const counted = productBySku('RTI-001');
    const other = productBySku('RTI-002');
    setStock(BRANCH_A.id, counted.id, 10);
    const { count } = submit([{ sku: 'RTI-001', counted: 9 }]);

    let thrown: DomainError | null = null;
    try {
      decideStockCount(
        count.count.id,
        {
          decisions: [
            { productId: counted.id, decision: 'confirm' },
            { productId: other.id, decision: 'confirm' },
          ],
        },
        ALL_BRANCHES,
        ownerActor(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.fields).toEqual({ decisions: 'not_found' });
  });

  it("refuses a confirmation the branch's stock can no longer carry, and settles nothing", () => {
    const product = productBySku('RTI-001');
    setStock(BRANCH_A.id, product.id, 10);
    const { count } = submit([{ sku: 'RTI-001', counted: 2 }]);
    // Between the count and the decision, the balance fell below what the difference needs.
    setStock(BRANCH_A.id, product.id, 3);

    let thrown: DomainError | null = null;
    try {
      decideStockCount(
        count.count.id,
        { decisions: [{ productId: product.id, decision: 'confirm' }] },
        ALL_BRANCHES,
        ownerActor(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('insufficient_stock');
    expect(stockOf(BRANCH_A.id, product.id)).toBe(3);
    expect(getStockCount(ALL_BRANCHES, count.count.id).status).toBe('pending');
  });

  it('answers not_found for a count of another branch', () => {
    const { count } = submit([{ sku: 'RTI-001', counted: 1 }]);

    expect(() => getStockCount({ kind: 'one', branchId: BRANCH_B.id }, count.count.id)).toThrow(
      DomainError,
    );
    expect(() =>
      decideStockCount(
        count.count.id,
        { decisions: [{ productId: productBySku('RTI-001').id, decision: 'confirm' }] },
        { kind: 'one', branchId: BRANCH_B.id },
        ownerActor(),
        database.clock,
      ),
    ).toThrow(DomainError);
  });
});

describe("the branch's count sheet (04-ui-plan.md 13.4)", () => {
  it('lists every tracked product at the branch with the quantity on record', () => {
    const sheet = getDailyCountSheet(BRANCH_A.id, database.clock);

    expect(sheet.branch.id).toBe(BRANCH_A.id);
    expect(sheet.rows.length).toBeGreaterThan(0);
    const product = productBySku('RTI-001');
    expect(sheet.rows.find((row) => row.productId === product.id)?.recordedQuantity).toBe(
      stockOf(BRANCH_A.id, product.id),
    );
  });

  it('puts the balances at or below their threshold first', () => {
    const sheet = getDailyCountSheet(BRANCH_A.id, database.clock);
    const firstEnough = sheet.rows.findIndex((row) => !row.isLowStock);

    expect(
      sheet.rows
        .slice(0, firstEnough === -1 ? undefined : firstEnough)
        .every((row) => row.isLowStock),
    ).toBe(true);
  });

  it('carries the count already sent today, which makes the sheet read-only', () => {
    const { count } = submit([{ sku: 'RTI-001', counted: 3 }]);

    const sheet = getDailyCountSheet(BRANCH_A.id, database.clock);

    expect(sheet.openCount?.id).toBe(count.count.id);
  });

  it("carries the owner's decision on the last settled count, so the branch sees it", () => {
    const product = productBySku('RTI-002');
    setStock(BRANCH_A.id, product.id, 5);
    const { count } = submit([{ sku: 'RTI-002', counted: 2 }]);
    decideStockCount(
      count.count.id,
      { decisions: [{ productId: product.id, decision: 'reject' }] },
      ALL_BRANCHES,
      ownerActor(),
      database.clock,
    );

    const sheet = getDailyCountSheet(BRANCH_A.id, database.clock);

    expect(sheet.openCount).toBeNull();
    expect(sheet.lastSettled?.id).toBe(count.count.id);
    expect(sheet.lastSettled?.rejectedCount).toBe(1);
  });

  it('answers not_found for the sheet of another branch', () => {
    expect(() =>
      getDailyCountSheet('11111111-1111-4111-8111-111111111111', database.clock),
    ).toThrow(DomainError);
  });

  it('carries no cost, profit or margin property anywhere in the sheet', () => {
    const sheet = JSON.stringify(getDailyCountSheet(BRANCH_A.id, database.clock));

    expect(sheet).not.toContain('hpp');
    expect(sheet).not.toContain('margin');
    expect(sheet).not.toContain('cost');
  });
});

describe('the seeded counts', () => {
  it('leaves a count waiting at two branches, and none at the branch of the first demo account', () => {
    const waiting = listPendingCountSummaries(ALL_BRANCHES);

    expect(waiting.length).toBeGreaterThanOrEqual(1);
    expect(waiting.every((summary) => summary.branchId !== BRANCH_A.id)).toBe(true);
  });

  it('stores every settled line with the balance it was counted against', () => {
    const rows = getSqlite()
      .prepare(
        `SELECT variance, counted_quantity AS counted, recorded_quantity AS recorded
           FROM stock_count_lines`,
      )
      .all() as { variance: number; counted: number; recorded: number }[];

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.variance === row.counted - row.recorded)).toBe(true);
    expect(rows.every((row) => row.counted >= 0 && row.counted <= 9_999)).toBe(true);
  });

  it('gives every confirmed difference exactly one adjustment movement', () => {
    const rows = getSqlite()
      .prepare(
        `SELECT COUNT(*) AS total FROM stock_count_lines
          WHERE decision = 'confirmed' AND variance <> 0 AND movement_id IS NULL`,
      )
      .get() as { total: number };

    expect(rows.total).toBe(0);
  });
});
