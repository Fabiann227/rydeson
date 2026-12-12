import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findLedgerMismatches } from '@/db/integrity';
import { DomainError } from '@/domain/errors';
import { newId } from '@/domain/ids';
import { MAX_STOCK_ON_HAND } from '@/domain/stock';
import { createBranch, updateBranch } from '@/features/branches/service';
import { createProduct } from '@/features/catalog/service';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  BRANCH_A,
  BRANCH_B,
  countRows,
  ledgerBalanceOf,
  ownerActor,
  productBySku,
  saleRequest,
  setStock,
  setupTestDatabase,
  staffActorA,
  stockOf,
  type TestDatabase,
} from '@/test/helpers';
import { completeSale } from '@/features/checkout/service';
import { getMonitor, getProductCard } from './queries';
import { recordProductStockEntry } from './service';

let database: TestDatabase;

function entry(overrides: Record<string, unknown> = {}) {
  const body = {
    id: newId(),
    branchId: BRANCH_A.id,
    productId: productBySku('RTI-001').id,
    type: 'stock_in' as const,
    quantity: 5,
    ...overrides,
  };
  return recordProductStockEntry(
    body as never,
    body.branchId as string,
    ownerActor(),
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

describe('the guarded decrement and invariant P (FR-16, NFR-4)', () => {
  it("moves only the named branch's balance", () => {
    const product = productBySku('RTI-001');
    setStock(BRANCH_A.id, product.id, 10);
    setStock(BRANCH_B.id, product.id, 10);

    entry({ quantity: 3 });

    expect(stockOf(BRANCH_A.id, product.id)).toBe(13);
    expect(stockOf(BRANCH_B.id, product.id)).toBe(10);
  });

  it('keeps every balance equal to its own branch ledger', () => {
    const product = productBySku('RTI-002');
    entry({ productId: product.id, quantity: 7 });
    entry({ branchId: BRANCH_B.id, productId: product.id, quantity: 2 });

    expect(stockOf(BRANCH_A.id, product.id)).toBe(ledgerBalanceOf(BRANCH_A.id, product.id));
    expect(stockOf(BRANCH_B.id, product.id)).toBe(ledgerBalanceOf(BRANCH_B.id, product.id));
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });

  it('refuses an adjustment that would take a balance below zero, and writes nothing', () => {
    const product = productBySku('RTI-003');
    setStock(BRANCH_A.id, product.id, 2);
    const movements = countRows('product_stock_movements');

    let thrown: DomainError | null = null;
    try {
      entry({
        productId: product.id,
        type: 'adjustment',
        direction: 'decrease',
        quantity: 5,
        reason: 'lost',
      });
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('insufficient_stock');
    expect(thrown?.details).toMatchObject({ kind: 'adjustment_below_zero', available: 2 });
    expect(stockOf(BRANCH_A.id, product.id)).toBe(2);
    expect(countRows('product_stock_movements')).toBe(movements);
  });

  it('refuses an entry that would pass the ceiling of 99.999', () => {
    const product = productBySku('RTI-004');
    setStock(BRANCH_A.id, product.id, MAX_STOCK_ON_HAND - 1);

    expect(() => entry({ productId: product.id, quantity: 5 })).toThrow(
      expect.objectContaining({ fields: { quantity: 'stock_above_maximum' } }),
    );
  });
});

describe('recording a stock entry (FR-25)', () => {
  it('stores a stock-in with the branch, the user and the new balance', () => {
    const product = productBySku('RTI-005');
    setStock(BRANCH_A.id, product.id, 4);

    const { entry: stored, replayed } = entry({ productId: product.id, quantity: 6 });

    expect(replayed).toBe(false);
    expect(stored.quantityOnHand).toBe(10);
    expect(stored.movement).toMatchObject({
      branchId: BRANCH_A.id,
      productId: product.id,
      type: 'stock_in',
      quantityDelta: 6,
      balanceAfter: 10,
      user: { role: 'owner' },
    });
  });

  it('stores an adjustment with its reason', () => {
    const product = productBySku('RTI-006');
    setStock(BRANCH_A.id, product.id, 9);

    const { entry: stored } = entry({
      productId: product.id,
      type: 'adjustment',
      direction: 'decrease',
      quantity: 2,
      reason: 'damaged',
    });

    expect(stored.movement).toMatchObject({
      type: 'adjustment',
      quantityDelta: -2,
      reason: 'damaged',
    });
    expect(stored.quantityOnHand).toBe(7);
  });

  it('answers the stored entry on a replay and records it once (FR-17)', () => {
    const product = productBySku('RTI-007');
    const id = newId();
    const body = {
      id,
      branchId: BRANCH_A.id,
      productId: product.id,
      type: 'stock_in' as const,
      quantity: 3,
    };

    const first = recordProductStockEntry(body as never, BRANCH_A.id, ownerActor(), database.clock);
    const second = recordProductStockEntry(
      body as never,
      BRANCH_A.id,
      ownerActor(),
      database.clock,
    );

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.entry.movement.id).toBe(first.entry.movement.id);
    expect(second.entry.quantityOnHand).toBe(first.entry.quantityOnHand);
    expect(countRows('product_stock_movements', 'idempotency_key = ?', id)).toBe(1);
  });

  it('refuses an untracked product and an unknown one', () => {
    expect(() => entry({ productId: productBySku('KOP-001').id })).toThrow(
      expect.objectContaining({ fields: { productId: 'not_tracked' } }),
    );
    expect(() => entry({ productId: newId() })).toThrow(
      expect.objectContaining({ fields: { productId: 'not_found' } }),
    );
  });

  it('refuses an unknown branch and an inactive one', () => {
    const owner = ownerActor();
    expect(() => entry({ branchId: newId() })).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    );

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

    expect(() => entry({ branchId: branch.id })).toThrow(
      expect.objectContaining({ code: 'branch_inactive' }),
    );
  });

  it('logs the entry against its branch (FR-61)', () => {
    const { entry: stored } = entry();

    expect(
      countRows(
        'activity_log',
        "action = 'stock_in_recorded' AND branch_id = ? AND record_id = ?",
        BRANCH_A.id,
        String(stored.movement.id),
      ),
    ).toBe(1);
  });

  it('counts the entry against the stock_entries cap (FR-34)', () => {
    getSqlite()
      .prepare("UPDATE visitor_counters SET used_count = cap_count WHERE area = 'stock_entries'")
      .run();

    expect(() => entry()).toThrow(expect.objectContaining({ code: 'stock_entries_cap_reached' }));
  });
});

describe('the owner stock monitor (FR-26)', () => {
  it('lists every tracked product at every branch, the ones needing attention first', () => {
    const monitor = getMonitor(ALL_BRANCHES);

    expect(monitor.rows).toHaveLength(4 * countRows('products', 'track_stock = 1'));
    const lowFirst = monitor.rows.findIndex((row) => !row.isLowStock);
    expect(monitor.rows.slice(0, lowFirst).every((row) => row.isLowStock)).toBe(true);
    expect(monitor.rows.every((row) => row.branchName.length > 0)).toBe(true);
    expect(monitor.lowStockCount).toBe(monitor.rows.filter((row) => row.isLowStock).length);
  });

  it('carries no cost field on any row (BR-5)', () => {
    expect(JSON.stringify(getMonitor(ALL_BRANCHES))).not.toContain('hpp');
  });

  it('shows one branch only when the scope names one', () => {
    const monitor = getMonitor({ kind: 'one', branchId: BRANCH_A.id });

    expect(monitor.rows.every((row) => row.branchId === BRANCH_A.id)).toBe(true);
  });
});

describe('the stock card (FR-26)', () => {
  it('shows the ledger newest first with a running balance, and the other branches', () => {
    const product = productBySku('RTI-008');
    setStock(BRANCH_A.id, product.id, 5);
    entry({ productId: product.id, quantity: 4 });
    entry({
      productId: product.id,
      type: 'adjustment',
      direction: 'decrease',
      quantity: 1,
      reason: 'lost',
    });

    const card = getProductCard(ALL_BRANCHES, BRANCH_A.id, product.id, 1);

    expect(card.quantityOnHand).toBe(8);
    expect(card.movements[0]).toMatchObject({ type: 'adjustment', balanceAfter: 8 });
    expect(card.movements[1]).toMatchObject({ type: 'stock_in', balanceAfter: 9 });
    expect(card.otherBranches.map((row) => row.branchId)).toContain(BRANCH_B.id);
    expect(card.branch).toMatchObject({ id: BRANCH_A.id, code: 'DAG' });
  });

  it('names the sale behind a sale movement', () => {
    const product = productBySku('RTI-001');
    setStock(BRANCH_A.id, product.id, 6);
    const request = saleRequest(BRANCH_A.id, [{ sku: 'RTI-001', quantity: 2 }]);
    completeSale(request as never, BRANCH_A.id, staffActorA(), 'id', database.clock);

    const card = getProductCard(ALL_BRANCHES, BRANCH_A.id, product.id, 1);

    expect(card.movements[0]).toMatchObject({
      type: 'sale',
      quantityDelta: -2,
      saleId: request.id,
    });
    expect(card.movements[0].saleNumber).toMatch(/^DAG-/);
  });

  it('answers not_found for an untracked product, an unknown one and a branch out of scope', () => {
    const tracked = productBySku('RTI-001').id;

    expect(() => getProductCard(ALL_BRANCHES, BRANCH_A.id, productBySku('KOP-001').id, 1)).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    );
    expect(() => getProductCard(ALL_BRANCHES, BRANCH_A.id, newId(), 1)).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    );
    expect(() =>
      getProductCard({ kind: 'one', branchId: BRANCH_A.id }, BRANCH_B.id, tracked, 1),
    ).toThrow(expect.objectContaining({ code: 'not_found' }));
  });

  it('pages the ledger 50 at a time', () => {
    const product = productBySku('RTI-002');
    const card = getProductCard(ALL_BRANCHES, BRANCH_A.id, product.id, 1);

    expect(card.pageSize).toBe(50);
    expect(card.movements.length).toBeLessThanOrEqual(50);
    expect(card.totalPages).toBe(Math.max(1, Math.ceil(card.totalItems / 50)));
  });
});

describe('balance rows are created eagerly (database.md rule 1)', () => {
  it('gives a new tracked product a zero balance at every branch', () => {
    const product = createProduct(
      {
        name: 'Kopi Uji Lacak',
        sku: 'UJI-LACAK',
        categoryId: (
          getSqlite().prepare("SELECT id FROM categories WHERE name = 'Kopi'").get() as {
            id: string;
          }
        ).id,
        priceAmount: 12_000,
        hppAmount: 5_000,
        trackStock: true,
        lowStockThreshold: 3,
        isActive: true,
      } as never,
      ownerActor(),
      database.clock,
    );

    expect(countRows('product_stock', 'product_id = ?', product.id)).toBe(4);
    expect(stockOf(BRANCH_A.id, product.id)).toBe(0);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });
});
