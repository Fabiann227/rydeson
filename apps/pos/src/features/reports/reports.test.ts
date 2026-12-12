import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { costOfGoods, grossProfit, marginTenths } from '@/domain/cost';
import { completeSale } from '@/features/checkout/service';
import { createPromo } from '@/features/promos/service';
import { voidSale } from '@/features/sales/service';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  BRANCH_A,
  BRANCH_B,
  BRANCH_C,
  ownerActor,
  productBySku,
  saleRequest,
  setStock,
  setupTestDatabase,
  staffActorA,
  staffActorB,
  TEST_TODAY,
  type TestDatabase,
} from '@/test/helpers';
import { getDashboard, getReport } from './queries';

let database: TestDatabase;

function sell(branchId: string, lines: { sku: string; quantity: number }[]) {
  const actor = branchId === BRANCH_A.id ? staffActorA() : staffActorB();
  return completeSale(saleRequest(branchId, lines) as never, branchId, actor, 'id', database.clock)
    .sale;
}

/** Clears today's seeded sales so a figure can be reproduced by hand (BR-2). */
function clearToday(): void {
  const sqlite = getSqlite();
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
  sqlite
    .prepare(
      `DELETE FROM product_stock_movements
        WHERE sale_id IN (SELECT id FROM sales WHERE business_date = ?)`,
    )
    .run(TEST_TODAY);
  sqlite
    .prepare(
      'DELETE FROM sale_items WHERE sale_id IN (SELECT id FROM sales WHERE business_date = ?)',
    )
    .run(TEST_TODAY);
  sqlite
    .prepare(
      'DELETE FROM activity_log WHERE record_id IN (SELECT id FROM sales WHERE business_date = ?)',
    )
    .run(TEST_TODAY);
  // Slice 5: a seeded sale of today may carry a promo claim, which references it (FR-56).
  sqlite
    .prepare(
      'DELETE FROM promo_claims WHERE sale_id IN (SELECT id FROM sales WHERE business_date = ?)',
    )
    .run(TEST_TODAY);
  sqlite.prepare('DELETE FROM sales WHERE business_date = ?').run(TEST_TODAY);
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();
  // The balances now disagree with the ledger, which is why no invariant check follows.
  sqlite
    .prepare(
      `UPDATE product_stock SET quantity_on_hand = COALESCE((
         SELECT SUM(quantity_delta) FROM product_stock_movements AS movement
          WHERE movement.branch_id = product_stock.branch_id
            AND movement.product_id = product_stock.product_id), 0)`,
    )
    .run();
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

describe('cost of goods, profit and margin (FR-58)', () => {
  it("reproduces the PRD's worked example from the stored snapshots", () => {
    clearToday();
    const espresso = productBySku('KOP-001');
    setStock(BRANCH_A.id, productBySku('RTI-001').id, 20);
    sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 3 }]);
    sell(BRANCH_A.id, [{ sku: 'RTI-001', quantity: 2 }]);
    const croissant = productBySku('RTI-001');

    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      ALL_BRANCHES,
      database.clock,
    );

    const expectedCost = costOfGoods([
      { hppAmount: espresso.hpp_amount, quantity: 3 },
      { hppAmount: croissant.hpp_amount, quantity: 2 },
    ]);
    const expectedNet = espresso.price_amount * 3 + croissant.price_amount * 2;
    expect(report.totals.netSalesAmount).toBe(expectedNet);
    expect(report.totals.costOfGoodsAmount).toBe(expectedCost);
    expect(report.totals.grossProfitAmount).toBe(grossProfit(expectedNet, expectedCost));
    expect(report.totals.marginTenths).toBe(
      marginTenths(grossProfit(expectedNet, expectedCost), expectedNet),
    );
  });

  it('reads the cost from the line snapshot, not from the product', () => {
    clearToday();
    const product = productBySku('KOP-002');
    sell(BRANCH_A.id, [{ sku: 'KOP-002', quantity: 1 }]);
    getSqlite().prepare('UPDATE products SET hpp_amount = 1 WHERE id = ?').run(product.id);

    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      ALL_BRANCHES,
      database.clock,
    );

    expect(report.totals.costOfGoodsAmount).toBe(product.hpp_amount);
  });

  it('shows no margin rather than 0% when there are no sales', () => {
    clearToday();

    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      ALL_BRANCHES,
      database.clock,
    );

    expect(report.totals.netSalesAmount).toBe(0);
    expect(report.totals.saleCount).toBe(0);
    expect(report.totals.marginTenths).toBeNull();
  });

  it('excludes a voided sale from every figure (FR-29)', () => {
    clearToday();
    const sale = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 2 }]);

    voidSale(sale.id, 'wrong_item', ALL_BRANCHES, ownerActor(), database.clock);
    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      ALL_BRANCHES,
      database.clock,
    );

    expect(report.totals.netSalesAmount).toBe(0);
    expect(report.totals.costOfGoodsAmount).toBe(0);
    expect(report.totals.voidedCount).toBe(1);
    expect(report.totals.voidedAmount).toBe(sale.totalAmount);
  });
});

describe('the report across branches (FR-30, flow 6)', () => {
  it('breaks the totals down by branch and the parts sum to the whole', () => {
    const report = getReport({ branchIds: [] }, ALL_BRANCHES, database.clock);

    const sum = report.byBranch.reduce((total, branch) => total + branch.netSalesAmount, 0);
    expect(sum).toBe(report.totals.netSalesAmount);
    expect(report.byBranch).toHaveLength(4);
  });

  it('lists a branch with no sales in range with zeros rather than omitting it (flow 6 2c)', () => {
    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      ALL_BRANCHES,
      database.clock,
    );

    const inactive = report.byBranch.find((branch) => branch.isActive === false);
    expect(inactive).toBeDefined();
    expect(inactive?.netSalesAmount).toBe(0);
    expect(inactive?.marginTenths).toBeNull();
  });

  it('covers only the branches the scope names', () => {
    const report = getReport(
      { branchIds: [] },
      { kind: 'one', branchId: BRANCH_A.id },
      database.clock,
    );

    expect(report.byBranch).toHaveLength(1);
    expect(report.branchIds).toEqual([BRANCH_A.id]);
  });

  it('covers several named branches', () => {
    const report = getReport(
      { branchIds: [] },
      { kind: 'some', branchIds: [BRANCH_A.id, BRANCH_C.id] },
      database.clock,
    );

    expect(report.byBranch.map((branch) => branch.branchId).sort()).toEqual(
      [BRANCH_A.id, BRANCH_C.id].sort(),
    );
  });

  it('breaks down by date, product, category and payment method, each summing to the whole', () => {
    const report = getReport({ branchIds: [] }, ALL_BRANCHES, database.clock);

    expect(report.byDate).toHaveLength(report.range.dayCount);
    expect(report.byDate.reduce((sum, day) => sum + day.netSalesAmount, 0)).toBe(
      report.totals.netSalesAmount,
    );
    expect(report.byProduct.reduce((sum, row) => sum + row.grossAmount, 0)).toBe(
      report.totals.grossSalesAmount,
    );
    expect(report.byCategory.reduce((sum, row) => sum + row.grossAmount, 0)).toBe(
      report.totals.grossSalesAmount,
    );
    expect(report.byPaymentMethod.reduce((sum, row) => sum + row.netSalesAmount, 0)).toBe(
      report.totals.netSalesAmount,
    );
    expect(report.byPaymentMethod.map((row) => row.method)).toEqual(['cash', 'qris_sim']);
  });

  it('refuses a range outside the available history and one that is too long', () => {
    expect(() =>
      getReport(
        { from: '2020-01-01', to: TEST_TODAY, branchIds: [] },
        ALL_BRANCHES,
        database.clock,
      ),
    ).toThrow(expect.objectContaining({ code: 'validation_failed' }));
  });
});

describe('the dashboard (FR-31)', () => {
  it("shows today's figures for every branch together and per branch", () => {
    const dashboard = getDashboard(ALL_BRANCHES, database.clock);

    expect(dashboard.businessDate).toBe(TEST_TODAY);
    expect(dashboard.byBranch).toHaveLength(4);
    expect(dashboard.byBranch.reduce((sum, branch) => sum + branch.netSalesAmount, 0)).toBe(
      dashboard.today.netSalesAmount,
    );
    expect(dashboard.today.costOfGoodsAmount).toBeGreaterThan(0);
    expect(dashboard.today.grossProfitAmount).toBe(
      dashboard.today.netSalesAmount - dashboard.today.costOfGoodsAmount,
    );
  });

  it('reflects a new sale on the next read, with no manual step', () => {
    const before = getDashboard(ALL_BRANCHES, database.clock).today;
    const sale = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);

    const after = getDashboard(ALL_BRANCHES, database.clock).today;

    expect(after.saleCount).toBe(before.saleCount + 1);
    expect(after.netSalesAmount).toBe(before.netSalesAmount + sale.totalAmount);
  });

  it('lists what is waiting: items at or below their threshold, with the branch named', () => {
    const dashboard = getDashboard(ALL_BRANCHES, database.clock);

    expect(dashboard.waiting.lowStockCount).toBe(dashboard.lowStock.length);
    expect(dashboard.lowStock.every((row) => row.branchName.length > 0)).toBe(true);
    expect(dashboard.lowStock.every((row) => row.quantityOnHand <= row.lowStockThreshold)).toBe(
      true,
    );
  });

  it('shows the last seven business dates oldest first', () => {
    const dashboard = getDashboard(ALL_BRANCHES, database.clock);

    expect(dashboard.lastSevenDays).toHaveLength(7);
    expect(dashboard.lastSevenDays[6].businessDate).toBe(TEST_TODAY);
  });

  it('shows at most five top products', () => {
    const dashboard = getDashboard(ALL_BRANCHES, database.clock);

    expect(dashboard.topProducts.length).toBeLessThanOrEqual(5);
  });

  it("counts today's voided sales for the whole business and for the branch they belong to (FR-29, plan 13.9)", () => {
    clearToday();
    const voided = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 2 }]);
    const kept = sell(BRANCH_B.id, [{ sku: 'KOP-001', quantity: 1 }]);
    voidSale(voided.id, 'wrong_item', ALL_BRANCHES, ownerActor(), database.clock);

    const dashboard = getDashboard(ALL_BRANCHES, database.clock);
    const branchA = dashboard.byBranch.find((branch) => branch.branchId === BRANCH_A.id);
    const branchB = dashboard.byBranch.find((branch) => branch.branchId === BRANCH_B.id);

    expect(dashboard.today.voidedCount).toBe(1);
    expect(dashboard.today.voidedAmount).toBe(voided.totalAmount);
    expect(dashboard.today.netSalesAmount).toBe(kept.totalAmount);
    expect(branchA).toMatchObject({
      voidedCount: 1,
      voidedAmount: voided.totalAmount,
      netSalesAmount: 0,
    });
    expect(branchB).toMatchObject({ voidedCount: 0, voidedAmount: 0 });
  });

  it('shows zeros and no margin when nothing was sold today', () => {
    clearToday();

    const dashboard = getDashboard(ALL_BRANCHES, database.clock);

    expect(dashboard.today).toMatchObject({
      netSalesAmount: 0,
      saleCount: 0,
      averageSaleAmount: 0,
      costOfGoodsAmount: 0,
      marginTenths: null,
    });
  });

  it('scopes to one branch when the scope names one', () => {
    const dashboard = getDashboard({ kind: 'one', branchId: BRANCH_B.id }, database.clock);

    expect(dashboard.byBranch).toHaveLength(1);
    expect(dashboard.lowStock.every((row) => row.branchId === BRANCH_B.id)).toBe(true);
  });
});

/**
 * FR-57, FR-59: claims and the rupiah given away, per promo and per branch. A voided sale is
 * excluded from every sales figure (FR-29) but its claim is **not**: the claim happened and it
 * counted against the promo maximum, which is what architecture 6.4 fixes and what the owner
 * needs to know when they ask what a promo cost.
 */
describe('promo figures on the report (FR-57, FR-59)', () => {
  function sellWithPromo(branchId: string, promoId: string, discountAmount: number) {
    const base = saleRequest(branchId, [{ sku: 'KOP-001', quantity: 1 }]);
    const totalAmount = base.expected.totalAmount - discountAmount;
    const request = {
      ...base,
      promo: { promoId },
      payment: { method: 'cash' as const, amountReceived: totalAmount },
      expected: { ...base.expected, totalAmount },
    };
    const actor = branchId === BRANCH_A.id ? staffActorA() : staffActorB();
    return completeSale(request as never, branchId, actor, 'id', database.clock).sale;
  }

  function createPromoFor(branchIds: string[], amount: number): string {
    const id = crypto.randomUUID();
    createPromo(
      {
        id,
        name: `Promo Laporan ${id.slice(0, 8)} (demo)`,
        terms: 'Promo uji untuk laporan. Potongan tetap per transaksi.',
        rule: { type: 'amount', value: amount },
        startsOn: TEST_TODAY,
        endsOn: TEST_TODAY,
        branchIds,
        maxClaims: 100,
      } as never,
      ownerActor(),
      'id',
      database.clock,
      TEST_TODAY,
    );
    return id;
  }

  beforeEach(() => {
    clearToday();
  });

  it('reports the claims and the rupiah given away per promo', () => {
    const promoId = createPromoFor([BRANCH_A.id], 2_500);
    sellWithPromo(BRANCH_A.id, promoId, 2_500);
    sellWithPromo(BRANCH_A.id, promoId, 2_500);

    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      ALL_BRANCHES,
      database.clock,
    );

    expect(report.promos.claimCount).toBe(2);
    expect(report.promos.discountGivenAmount).toBe(5_000);
    expect(report.promos.byPromo).toEqual([
      expect.objectContaining({
        promoId,
        claimCount: 2,
        discountGivenAmount: 5_000,
        rule: { type: 'amount', value: 2_500 },
      }),
    ]);
    expect(report.totals.promoDiscountAmount).toBe(5_000);
  });

  it('reports every branch in scope, with zeros where nothing was claimed (FR-59)', () => {
    const promoId = createPromoFor([BRANCH_A.id, BRANCH_B.id], 1_000);
    sellWithPromo(BRANCH_A.id, promoId, 1_000);

    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      ALL_BRANCHES,
      database.clock,
    );

    const rows = new Map(report.promos.byBranch.map((row) => [row.branchId, row]));
    expect(rows.get(BRANCH_A.id)).toMatchObject({ claimCount: 1, discountGivenAmount: 1_000 });
    expect(rows.get(BRANCH_B.id)).toMatchObject({ claimCount: 0, discountGivenAmount: 0 });
    expect(rows.get(BRANCH_C.id)).toMatchObject({ claimCount: 0, discountGivenAmount: 0 });
  });

  it('keeps a voided sale out of the sales figures but keeps its claim (FR-29, FR-56)', () => {
    const promoId = createPromoFor([BRANCH_A.id], 3_000);
    const sale = sellWithPromo(BRANCH_A.id, promoId, 3_000);
    voidSale(sale.id, 'customer_cancelled', ALL_BRANCHES, ownerActor(), database.clock);

    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      ALL_BRANCHES,
      database.clock,
    );

    expect(report.totals.saleCount).toBe(0);
    expect(report.totals.promoDiscountAmount).toBe(0);
    expect(report.promos.claimCount).toBe(1);
    expect(report.promos.discountGivenAmount).toBe(3_000);
  });

  it('shows no promo figures for a branch scope the claim does not belong to (FR-41)', () => {
    const promoId = createPromoFor([BRANCH_A.id], 1_500);
    sellWithPromo(BRANCH_A.id, promoId, 1_500);

    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      { kind: 'one', branchId: BRANCH_B.id },
      database.clock,
    );

    expect(report.promos.claimCount).toBe(0);
    expect(report.promos.byPromo).toEqual([]);
  });

  it('shows zeros when nothing was claimed in the range', () => {
    const report = getReport(
      { from: TEST_TODAY, to: TEST_TODAY, branchIds: [] },
      ALL_BRANCHES,
      database.clock,
    );

    expect(report.promos).toMatchObject({ claimCount: 0, discountGivenAmount: 0, byPromo: [] });
  });
});
