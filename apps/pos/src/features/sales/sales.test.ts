import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '@/db/client';
import { findLedgerMismatches } from '@/db/integrity';
import { newId } from '@/domain/ids';
import { completeSale } from '@/features/checkout/service';
import { ALL_BRANCHES } from '@/lib/scope';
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
import { getSale, listSales } from './queries';
import { voidSale } from './service';

let database: TestDatabase;

const scopeA = { kind: 'one' as const, branchId: BRANCH_A.id };

function sell(branchId: string, lines: { sku: string; quantity: number }[]) {
  const actor = branchId === BRANCH_A.id ? staffActorA() : staffActorB();
  return completeSale(saleRequest(branchId, lines) as never, branchId, actor, 'id', database.clock)
    .sale;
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

describe('staff transaction history (FR-27)', () => {
  it("lists that branch's sales only, newest first", () => {
    const list = listSales({}, scopeA, database.clock);

    expect(list.totalItems).toBeGreaterThan(0);
    expect(list.items.every((item) => item.branchId === BRANCH_A.id)).toBe(true);
    expect(list.items[0].completedAt >= list.items[1].completedAt).toBe(true);
    expect(list.branchId).toBe(BRANCH_A.id);
  });

  it('covers the whole available history, not only today (revision 2)', () => {
    const list = listSales({}, scopeA, database.clock);

    expect(list.range.to).toBe(TEST_TODAY);
    expect(list.range.from < TEST_TODAY).toBe(true);
  });

  it('pages 50 at a time with a stable order', () => {
    const list = listSales({}, scopeA, database.clock);

    expect(list.pageSize).toBe(50);
    expect(list.items.length).toBeLessThanOrEqual(50);
    expect(list.totalPages).toBe(Math.max(1, Math.ceil(list.totalItems / 50)));
  });

  it('filters by status and by business date', () => {
    const voided = listSales({ status: 'void' }, ALL_BRANCHES, database.clock);
    const oneDay = listSales({ from: TEST_TODAY, to: TEST_TODAY }, scopeA, database.clock);

    expect(voided.items.every((item) => item.status === 'void')).toBe(true);
    expect(oneDay.items.every((item) => item.businessDate === TEST_TODAY)).toBe(true);
  });

  it('finds a sale by its exact transaction number across every date in scope', () => {
    const sale = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);

    const found = listSales({ number: sale.saleNumber }, scopeA, database.clock);

    expect(found.totalItems).toBe(1);
    expect(found.items[0].id).toBe(sale.id);
  });

  it('answers nothing for a number that belongs to another branch', () => {
    const atB = sell(BRANCH_B.id, [{ sku: 'KOP-001', quantity: 1 }]);

    const found = listSales({ number: atB.saleNumber }, scopeA, database.clock);

    expect(found.totalItems).toBe(0);
  });

  it('refuses a range whose end is before its start', () => {
    expect(() => listSales({ from: TEST_TODAY, to: '2026-01-01' }, scopeA, database.clock)).toThrow(
      expect.objectContaining({ fields: { to: 'range_end_before_start' } }),
    );
  });

  it('carries no cost field on any row (BR-5)', () => {
    expect(JSON.stringify(listSales({}, ALL_BRANCHES, database.clock))).not.toContain('hpp');
  });
});

describe('one sale with its receipt data (FR-19, FR-41)', () => {
  it('reads a sale of the actor own branch', () => {
    const sale = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 2 }]);

    const read = getSale(sale.id, scopeA);

    expect(read.id).toBe(sale.id);
    expect(read.items).toHaveLength(1);
    expect(read.branch.name).toBe(BRANCH_A.name);
    expect(read.completedBy.displayName.length).toBeGreaterThan(0);
  });

  it("answers not_found for another branch's sale, the same as for an unknown id", () => {
    const atB = sell(BRANCH_B.id, [{ sku: 'KOP-001', quantity: 1 }]);

    expect(() => getSale(atB.id, scopeA)).toThrow(expect.objectContaining({ code: 'not_found' }));
    expect(() => getSale(newId(), scopeA)).toThrow(expect.objectContaining({ code: 'not_found' }));
  });

  it('lets the owner read any branch', () => {
    const atB = sell(BRANCH_B.id, [{ sku: 'KOP-001', quantity: 1 }]);

    expect(getSale(atB.id, ALL_BRANCHES).branch.id).toBe(BRANCH_B.id);
  });
});

describe('voiding a transaction (FR-28, FR-29)', () => {
  it('marks it void with who, when and why, and returns stock to that branch', () => {
    const product = productBySku('RTI-001');
    setStock(BRANCH_A.id, product.id, 10);
    setStock(BRANCH_B.id, product.id, 10);
    const sale = sell(BRANCH_A.id, [{ sku: 'RTI-001', quantity: 3 }]);
    expect(stockOf(BRANCH_A.id, product.id)).toBe(7);

    const voided = voidSale(sale.id, 'wrong_item', ALL_BRANCHES, ownerActor(), database.clock);

    expect(voided.status).toBe('void');
    expect(voided.void).toMatchObject({ reason: 'wrong_item', by: { role: 'owner' } });
    expect(stockOf(BRANCH_A.id, product.id)).toBe(10);
    expect(stockOf(BRANCH_B.id, product.id)).toBe(10);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });

  it('keeps the original sale and its movements visible', () => {
    const product = productBySku('RTI-002');
    setStock(BRANCH_A.id, product.id, 8);
    const sale = sell(BRANCH_A.id, [{ sku: 'RTI-002', quantity: 2 }]);

    voidSale(sale.id, 'customer_cancelled', ALL_BRANCHES, ownerActor(), database.clock);

    expect(countRows('sale_items', 'sale_id = ?', sale.id)).toBe(1);
    expect(countRows('product_stock_movements', "sale_id = ? AND type = 'sale'", sale.id)).toBe(1);
    expect(countRows('product_stock_movements', "sale_id = ? AND type = 'void'", sale.id)).toBe(1);
  });

  it('refuses a second void and changes nothing (409)', () => {
    const sale = sell(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);
    voidSale(sale.id, 'wrong_item', ALL_BRANCHES, ownerActor(), database.clock);
    const movements = countRows('product_stock_movements');

    expect(() =>
      voidSale(sale.id, 'wrong_item', ALL_BRANCHES, ownerActor(), database.clock),
    ).toThrow(expect.objectContaining({ code: 'sale_already_void' }));
    expect(countRows('product_stock_movements')).toBe(movements);
  });

  it('answers not_found for an unknown sale and for one outside the scope', () => {
    const atB = sell(BRANCH_B.id, [{ sku: 'KOP-001', quantity: 1 }]);

    expect(() =>
      voidSale(newId(), 'wrong_item', ALL_BRANCHES, ownerActor(), database.clock),
    ).toThrow(expect.objectContaining({ code: 'not_found' }));
    expect(() => voidSale(atB.id, 'wrong_item', scopeA, ownerActor(), database.clock)).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    );
    expect(countRows('sales', "id = ? AND status = 'completed'", atB.id)).toBe(1);
  });

  it('logs the void against the branch of the sale (FR-61)', () => {
    const sale = sell(BRANCH_B.id, [{ sku: 'KOP-001', quantity: 1 }]);

    voidSale(sale.id, 'test_transaction', ALL_BRANCHES, ownerActor(), database.clock);

    expect(
      countRows(
        'activity_log',
        "action = 'sale_voided' AND record_id = ? AND branch_id = ?",
        sale.id,
        BRANCH_B.id,
      ),
    ).toBe(1);
  });
});
