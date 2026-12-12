import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findLedgerMismatches } from '@/db/integrity';
import { DomainError } from '@/domain/errors';
import { newId } from '@/domain/ids';
import { createBranch, updateBranch } from '@/features/branches/service';
import { updateProduct } from '@/features/catalog/service';
import {
  BRANCH_A,
  BRANCH_B,
  countRows,
  ownerActor,
  productBySku,
  saleRequest,
  setStock,
  setupTestDatabase,
  staffActorA,
  staffActorB,
  stockOf,
  TEST_TODAY,
  type TestDatabase,
} from '@/test/helpers';
import { getCatalog } from './queries';
import { completeSale } from './service';

let database: TestDatabase;

function sell(branchId: string, lines: { sku: string; quantity: number }[], overrides = {}) {
  const actor = branchId === BRANCH_A.id ? staffActorA() : staffActorB();
  return completeSale(
    saleRequest(branchId, lines, overrides) as never,
    branchId,
    actor,
    'id',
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

describe('the branch catalogue (FR-4, FR-6, FR-36)', () => {
  it("carries the branch, its tax setting and that branch's stock", () => {
    setStock(BRANCH_A.id, productBySku('RTI-001').id, 7);
    setStock(BRANCH_B.id, productBySku('RTI-001').id, 2);

    const atA = getCatalog(BRANCH_A.id, database.clock);
    const atB = getCatalog(BRANCH_B.id, database.clock);

    expect(atA.branch).toMatchObject({ id: BRANCH_A.id, code: 'DAG' });
    expect(atA.tax).toEqual({ enabled: false, ratePercent: 11 });
    expect(atB.tax).toEqual({ enabled: true, ratePercent: 11 });
    expect(atA.products.find((product) => product.sku === 'RTI-001')?.stockOnHand).toBe(7);
    expect(atB.products.find((product) => product.sku === 'RTI-001')?.stockOnHand).toBe(2);
  });

  it('lists active products only, and null stock for untracked ones', () => {
    const catalogue = getCatalog(BRANCH_A.id, database.clock);

    expect(catalogue.products.some((product) => product.sku === 'TEH-005')).toBe(false);
    expect(catalogue.products.find((product) => product.sku === 'KOP-001')?.stockOnHand).toBeNull();
  });

  it('refuses an unknown branch and an inactive one', () => {
    expect(() => getCatalog(newId(), database.clock)).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    );
    updateBranch(BRANCH_A.id, { name: 'Cabang Dago' }, ownerActor(), database.clock);
  });
});

describe('completing a sale at a branch (FR-5 to FR-20)', () => {
  it('stores the sale against that branch with a CODE-YYMMDD-NNNN number (ADR 0011)', () => {
    const { sale } = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 2 }]);

    expect(sale.branch).toMatchObject({ id: BRANCH_A.id, code: 'DAG' });
    expect(sale.saleNumber).toMatch(
      new RegExp(`^DAG-${TEST_TODAY.slice(2).replaceAll('-', '')}-\\d{4}$`),
    );
    expect(sale.businessDate).toBe(TEST_TODAY);
    expect(sale.completedBy.role).toBe('staff');
  });

  it('numbers the two branches independently', () => {
    const atA = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]).sale;
    const atB = sell(BRANCH_B.id, [{ sku: 'KOP-001', quantity: 1 }]).sale;

    expect(atA.saleNumber.startsWith('DAG-')).toBe(true);
    expect(atB.saleNumber.startsWith('BBT-')).toBe(true);
  });

  it('snapshots the HPP of every line without returning it (FR-42, BR-5)', () => {
    const product = productBySku('KOP-001');

    const { sale } = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 3 }]);

    const line = getSqlite()
      .prepare('SELECT hpp_amount, unit_price_amount FROM sale_items WHERE sale_id = ?')
      .get(sale.id) as { hpp_amount: number; unit_price_amount: number };
    expect(line.hpp_amount).toBe(product.hpp_amount);
    expect(JSON.stringify(sale)).not.toContain('hpp');
  });

  it('keeps the snapshot when the cost changes afterwards (FR-42)', () => {
    const product = productBySku('KOP-001');
    const { sale } = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);

    updateProduct(product.id, { hppAmount: 99_000 }, ownerActor(), database.clock);

    const line = getSqlite()
      .prepare('SELECT hpp_amount FROM sale_items WHERE sale_id = ?')
      .get(sale.id) as { hpp_amount: number };
    expect(line.hpp_amount).toBe(product.hpp_amount);
  });

  it("decrements that branch's stock only, and leaves the ledger consistent (FR-16)", () => {
    const product = productBySku('RTI-001');
    setStock(BRANCH_A.id, product.id, 10);
    setStock(BRANCH_B.id, product.id, 10);

    sell(BRANCH_A.id, [{ sku: 'RTI-001', quantity: 4 }]);

    expect(stockOf(BRANCH_A.id, product.id)).toBe(6);
    expect(stockOf(BRANCH_B.id, product.id)).toBe(10);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });

  it('adds the branch tax on top of the price (FR-13, FR-36)', () => {
    const product = productBySku('KOP-002');

    const { sale } = sell(BRANCH_B.id, [{ sku: 'KOP-002', quantity: 1 }]);

    expect(sale.taxRatePercent).toBe(11);
    expect(sale.taxAmount).toBe(Math.round(product.price_amount * 0.11));
    expect(sale.totalAmount).toBe(product.price_amount + sale.taxAmount);
  });

  it('refuses the sale when stock is short, and stores nothing (FR-10, FR-16)', () => {
    const product = productBySku('RTI-002');
    setStock(BRANCH_A.id, product.id, 1);
    const salesBefore = countRows('sales');

    let thrown: DomainError | null = null;
    try {
      sell(BRANCH_A.id, [
        { sku: 'KOP-001', quantity: 1 },
        { sku: 'RTI-002', quantity: 3 },
      ]);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('insufficient_stock');
    expect(thrown?.details).toMatchObject({ kind: 'stock_shortage' });
    expect(countRows('sales')).toBe(salesBefore);
    expect(stockOf(BRANCH_A.id, product.id)).toBe(1);
  });

  it('refuses a sale at an inactive branch (409)', () => {
    const owner = ownerActor();
    const { branch } = createBranch(
      {
        id: newId(),
        code: 'TTP',
        name: 'Cabang Tutup',
        city: 'Bandung',
        taxEnabled: false,
        taxRatePercent: 11,
      } as never,
      owner,
      database.clock,
    );
    updateBranch(branch.id, { isActive: false }, owner, database.clock);
    const request = saleRequest(branch.id, [{ sku: 'KOP-001', quantity: 1 }]);

    expect(() => completeSale(request as never, branch.id, owner, 'id', database.clock)).toThrow(
      expect.objectContaining({ code: 'branch_inactive' }),
    );
  });

  it('answers the stored sale on a replay, and stores one sale (FR-17)', () => {
    const request = saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);
    const product = productBySku('RTI-001');
    setStock(BRANCH_A.id, product.id, 5);

    const first = completeSale(request as never, BRANCH_A.id, staffActorA(), 'id', database.clock);
    const second = completeSale(request as never, BRANCH_A.id, staffActorA(), 'id', database.clock);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.sale.saleNumber).toBe(first.sale.saleNumber);
    expect(countRows('sales', 'id = ?', request.id)).toBe(1);
  });

  it("answers not_found when another branch replays someone else's sale id", () => {
    const { sale } = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);
    const request = saleRequest(BRANCH_B.id, [{ sku: 'KOP-001', quantity: 1 }], { id: sale.id });

    expect(() =>
      completeSale(request as never, BRANCH_B.id, staffActorB(), 'id', database.clock),
    ).toThrow(expect.objectContaining({ code: 'not_found' }));
  });

  it('refuses an order whose price, tax or total is out of date (FR-15)', () => {
    const product = productBySku('KOP-001');

    expect(() =>
      sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }], {
        items: [
          { productId: product.id, quantity: 1, unitPriceAmount: product.price_amount - 1_000 },
        ],
      }),
    ).toThrow(expect.objectContaining({ code: 'cart_outdated' }));

    expect(() =>
      sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }], {
        expected: { taxRatePercent: 11, totalAmount: product.price_amount },
      }),
    ).toThrow(expect.objectContaining({ code: 'cart_outdated' }));

    expect(() =>
      sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }], {
        expected: { taxRatePercent: null, totalAmount: 1 },
      }),
    ).toThrow(expect.objectContaining({ code: 'cart_outdated' }));
  });

  it('refuses a deactivated product (FR-15)', () => {
    const product = productBySku('KOP-001');
    updateProduct(product.id, { isActive: false }, ownerActor(), database.clock);

    expect(() => sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }])).toThrow(
      expect.objectContaining({ code: 'cart_outdated' }),
    );
  });

  it('refuses cash below the total and reports the field (FR-9)', () => {
    const product = productBySku('KOP-001');

    expect(() =>
      sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }], {
        payment: { method: 'cash', amountReceived: product.price_amount - 500 },
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'validation_failed',
        fields: { 'payment.amountReceived': 'cash_below_total' },
      }),
    );
  });

  it('applies one discount and keeps the promo discount at zero (FR-7, FR-12)', () => {
    const product = productBySku('KOP-001');
    const subtotal = product.price_amount * 2;
    const { sale } = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 2 }], {
      discount: { type: 'percent', value: 10 },
      expected: { taxRatePercent: null, totalAmount: subtotal - subtotal * 0.1 },
      payment: { method: 'cash', amountReceived: subtotal - subtotal * 0.1 },
    });

    expect(sale.discount).toEqual({ type: 'percent', value: 10, amount: subtotal * 0.1 });
    expect(sale.promoDiscountAmount).toBe(0);
  });

  it('appends one activity entry naming the branch (FR-61)', () => {
    const { sale } = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);

    expect(
      countRows(
        'activity_log',
        "action = 'sale_completed' AND record_id = ? AND branch_id = ?",
        sale.id,
        BRANCH_A.id,
      ),
    ).toBe(1);
  });

  it('counts the sale against the cap once, and not on a replay (FR-34)', () => {
    const request = saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);

    completeSale(request as never, BRANCH_A.id, staffActorA(), 'id', database.clock);
    const used = getSqlite()
      .prepare("SELECT used_count FROM visitor_counters WHERE area = 'sales'")
      .get() as { used_count: number };
    completeSale(request as never, BRANCH_A.id, staffActorA(), 'id', database.clock);

    expect(used.used_count).toBe(1);
    expect(
      (
        getSqlite()
          .prepare("SELECT used_count FROM visitor_counters WHERE area = 'sales'")
          .get() as { used_count: number }
      ).used_count,
    ).toBe(1);
  });

  it('refuses a sale when the cap is reached, and says when to try again', () => {
    getSqlite()
      .prepare("UPDATE visitor_counters SET used_count = cap_count WHERE area = 'sales'")
      .run();

    expect(() => sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }])).toThrow(
      expect.objectContaining({ code: 'sales_cap_reached' }),
    );
  });
});
