import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findLedgerMismatches, findSupplyStockMismatches } from '@/db/integrity';
import { DomainError } from '@/domain/errors';
import { newId } from '@/domain/ids';
import { CENTRAL_LOCATION, CENTRAL_LOCATION_PARAM } from '@/domain/supply';
import {
  BRANCH_A,
  BRANCH_B,
  BRANCH_INACTIVE,
  countRows,
  ownerActor,
  setupTestDatabase,
  staffActorA,
  type TestDatabase,
} from '@/test/helpers';
import { getBranchSupplyStock, getDistribution, getSupplyCard, getSupplyMonitor } from './queries';
import { resolveSupplyScope } from './schema';
import { createDistribution, recordSupplyStockEntry } from './service';

let database: TestDatabase;

const CENTRAL = { kind: 'central' as const };
const EVERYWHERE = { includeCentral: true, branches: { kind: 'all' as const } };

function itemByName(name: string): { id: string; name: string } {
  const row = getSqlite().prepare('SELECT id, name FROM supply_items WHERE name = ?').get(name) as
    { id: string; name: string } | undefined;
  if (!row) {
    throw new Error(`No seeded supply item named ${name}`);
  }
  return row;
}

function balanceOf(stockLocation: string, supplyItemId: string): number {
  const row = getSqlite()
    .prepare(
      'SELECT quantity_on_hand AS onHand FROM supply_stock WHERE stock_location = ? AND supply_item_id = ?',
    )
    .get(stockLocation, supplyItemId) as { onHand: number } | undefined;
  if (!row) {
    throw new Error(`No supply_stock row for ${stockLocation}`);
  }
  return row.onHand;
}

function ledgerBalanceOf(stockLocation: string, supplyItemId: string): number {
  const row = getSqlite()
    .prepare(
      `SELECT COALESCE(SUM(quantity_delta), 0) AS balance FROM supply_stock_movements
        WHERE stock_location = ? AND supply_item_id = ?`,
    )
    .get(stockLocation, supplyItemId) as { balance: number };
  return row.balance;
}

function setSupplyBalance(stockLocation: string, supplyItemId: string, quantity: number): void {
  const current = balanceOf(stockLocation, supplyItemId);
  const delta = quantity - current;
  if (delta === 0) {
    return;
  }
  // One movement carries at most 9.999, so a large change is written as several, which keeps
  // invariant S true for every test that checks it afterwards.
  const insert = getSqlite().prepare(
    `INSERT INTO supply_stock_movements (stock_location, branch_id, supply_item_id, type,
       quantity_delta, reason, distribution_id, user_id, idempotency_key, created_at)
     VALUES (?, ?, ?, 'adjustment', ?, 'other', NULL, ?, NULL, ?)`,
  );
  const owner = getSqlite().prepare("SELECT id FROM users WHERE role = 'owner'").get() as {
    id: string;
  };
  const branchId = stockLocation === CENTRAL_LOCATION ? null : stockLocation;
  const step = delta > 0 ? 9_999 : -9_999;
  for (let written = 0; written !== delta;) {
    const remaining = delta - written;
    const chunk = Math.abs(remaining) > 9_999 ? step : remaining;
    insert.run(stockLocation, branchId, supplyItemId, chunk, owner.id, Date.now());
    written += chunk;
  }
  getSqlite()
    .prepare(
      'UPDATE supply_stock SET quantity_on_hand = ?, updated_at = ? WHERE stock_location = ? AND supply_item_id = ?',
    )
    .run(quantity, Date.now(), stockLocation, supplyItemId);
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

describe('supply stock entries (FR-25, invariant S)', () => {
  it('records a stock-in at the central store and moves no branch balance', () => {
    const item = itemByName('Bubuk Matcha');
    const branchBefore = balanceOf(BRANCH_A.id, item.id);
    const centralBefore = balanceOf(CENTRAL_LOCATION, item.id);

    const { entry } = recordSupplyStockEntry(
      {
        id: newId(),
        location: CENTRAL,
        supplyItemId: item.id,
        type: 'stock_in',
        quantity: 40,
      },
      ownerActor(),
      database.clock,
    );

    expect(entry.quantityOnHand).toBe(centralBefore + 40);
    expect(balanceOf(CENTRAL_LOCATION, item.id)).toBe(centralBefore + 40);
    expect(balanceOf(BRANCH_A.id, item.id)).toBe(branchBefore);
  });

  it('keeps every balance equal to the ledger of its own location', () => {
    const item = itemByName('Sirup Vanila');
    recordSupplyStockEntry(
      { id: newId(), location: CENTRAL, supplyItemId: item.id, type: 'stock_in', quantity: 20 },
      ownerActor(),
      database.clock,
    );
    recordSupplyStockEntry(
      {
        id: newId(),
        location: { kind: 'branch', branchId: BRANCH_A.id },
        supplyItemId: item.id,
        type: 'stock_in',
        quantity: 5,
      },
      ownerActor(),
      database.clock,
    );

    expect(balanceOf(CENTRAL_LOCATION, item.id)).toBe(ledgerBalanceOf(CENTRAL_LOCATION, item.id));
    expect(balanceOf(BRANCH_A.id, item.id)).toBe(ledgerBalanceOf(BRANCH_A.id, item.id));
    expect(findSupplyStockMismatches(getDb())).toEqual([]);
  });

  it('refuses an adjustment that would take a location below zero, and writes nothing', () => {
    const item = itemByName('Stiker Logo');
    setSupplyBalance(BRANCH_A.id, item.id, 3);
    const movements = countRows('supply_stock_movements');

    let thrown: DomainError | null = null;
    try {
      recordSupplyStockEntry(
        {
          id: newId(),
          location: { kind: 'branch', branchId: BRANCH_A.id },
          supplyItemId: item.id,
          type: 'adjustment',
          direction: 'decrease',
          quantity: 4,
          reason: 'lost',
        },
        ownerActor(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('insufficient_stock');
    expect(thrown?.details).toEqual({
      kind: 'adjustment_below_zero',
      name: item.name,
      available: 3,
    });
    expect(balanceOf(BRANCH_A.id, item.id)).toBe(3);
    expect(countRows('supply_stock_movements')).toBe(movements);
  });

  it('records the same entry id once, and answers the replay with the stored movement', () => {
    const item = itemByName('Es Batu Kristal');
    const id = newId();
    const request = {
      id,
      location: CENTRAL,
      supplyItemId: item.id,
      type: 'stock_in' as const,
      quantity: 50,
    };

    const first = recordSupplyStockEntry(request, ownerActor(), database.clock);
    const second = recordSupplyStockEntry(request, ownerActor(), database.clock);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.entry.movement.id).toBe(first.entry.movement.id);
    expect(countRows('supply_stock_movements', 'idempotency_key = ?', id)).toBe(1);
  });

  it('refuses an entry for an unknown item by naming the field', () => {
    let thrown: DomainError | null = null;
    try {
      recordSupplyStockEntry(
        {
          id: newId(),
          location: CENTRAL,
          supplyItemId: '11111111-1111-4111-8111-111111111111',
          type: 'stock_in',
          quantity: 1,
        },
        ownerActor(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('validation_failed');
    expect(thrown?.fields).toEqual({ supplyItemId: 'not_found' });
  });
});

describe('distribution (FR-46)', () => {
  const request = (overrides: Record<string, unknown> = {}) => ({
    id: newId(),
    branchId: BRANCH_A.id,
    direction: 'to_branch' as const,
    lines: [{ supplyItemId: itemByName('Gelas Plastik 16 oz').id, quantity: 20 }],
    ...overrides,
  });

  it('moves the quantity out of the central store and into the branch under one reference', () => {
    const item = itemByName('Gelas Plastik 16 oz');
    setSupplyBalance(CENTRAL_LOCATION, item.id, 100);
    setSupplyBalance(BRANCH_A.id, item.id, 10);

    const { distribution } = createDistribution(request(), ownerActor(), database.clock);

    expect(balanceOf(CENTRAL_LOCATION, item.id)).toBe(80);
    expect(balanceOf(BRANCH_A.id, item.id)).toBe(30);
    const movements = getSqlite()
      .prepare(
        `SELECT stock_location AS location, type, quantity_delta AS delta
           FROM supply_stock_movements WHERE distribution_id = ? ORDER BY id`,
      )
      .all(distribution.id);
    expect(movements).toEqual([
      { location: CENTRAL_LOCATION, type: 'distribution_out', delta: -20 },
      { location: BRANCH_A.id, type: 'distribution_in', delta: 20 },
    ]);
  });

  it('keeps the two ledgers summing to the same total before and after (F-14)', () => {
    const item = itemByName('Sedotan Kertas');
    setSupplyBalance(CENTRAL_LOCATION, item.id, 60);
    setSupplyBalance(BRANCH_A.id, item.id, 5);
    const before = balanceOf(CENTRAL_LOCATION, item.id) + balanceOf(BRANCH_A.id, item.id);

    createDistribution(
      request({ lines: [{ supplyItemId: item.id, quantity: 25 }] }),
      ownerActor(),
      database.clock,
    );

    expect(balanceOf(CENTRAL_LOCATION, item.id) + balanceOf(BRANCH_A.id, item.id)).toBe(before);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });

  it('refuses the whole distribution when one line is above the central balance', () => {
    const plenty = itemByName('Susu Segar');
    const scarce = itemByName('Bubuk Matcha');
    setSupplyBalance(CENTRAL_LOCATION, plenty.id, 500);
    setSupplyBalance(CENTRAL_LOCATION, scarce.id, 10);
    const plentyBefore = balanceOf(CENTRAL_LOCATION, plenty.id);

    const refused = request({
      lines: [
        { supplyItemId: plenty.id, quantity: 100 },
        { supplyItemId: scarce.id, quantity: 11 },
      ],
    });
    let thrown: DomainError | null = null;
    try {
      createDistribution(refused, ownerActor(), database.clock);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('insufficient_stock');
    expect(thrown?.details).toEqual({
      kind: 'supply_shortage',
      shortages: [{ supplyItemId: scarce.id, name: scarce.name, available: 10 }],
    });
    expect(balanceOf(CENTRAL_LOCATION, plenty.id)).toBe(plentyBefore);
    // The rollback took the distribution and its lines with it, not only the movements.
    expect(countRows('distributions', 'id = ?', refused.id)).toBe(0);
    expect(countRows('distribution_lines', 'distribution_id = ?', refused.id)).toBe(0);
    expect(countRows('supply_stock_movements', 'distribution_id = ?', refused.id)).toBe(0);
  });

  it('names every failing item at once, so one answer explains the whole refusal', () => {
    const first = itemByName('Bubuk Cokelat');
    const second = itemByName('Teh Melati Kering');
    setSupplyBalance(CENTRAL_LOCATION, first.id, 1);
    setSupplyBalance(CENTRAL_LOCATION, second.id, 2);

    let thrown: DomainError | null = null;
    try {
      createDistribution(
        request({
          lines: [
            { supplyItemId: first.id, quantity: 5 },
            { supplyItemId: second.id, quantity: 5 },
          ],
        }),
        ownerActor(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.details).toMatchObject({
      kind: 'supply_shortage',
      shortages: [
        { supplyItemId: first.id, available: 1 },
        { supplyItemId: second.id, available: 2 },
      ],
    });
  });

  it('sends supplies back from a branch to the central store', () => {
    const item = itemByName('Kantong Kertas Kecil');
    setSupplyBalance(BRANCH_A.id, item.id, 30);
    const centralBefore = balanceOf(CENTRAL_LOCATION, item.id);

    createDistribution(
      request({ direction: 'to_central', lines: [{ supplyItemId: item.id, quantity: 12 }] }),
      ownerActor(),
      database.clock,
    );

    expect(balanceOf(BRANCH_A.id, item.id)).toBe(18);
    expect(balanceOf(CENTRAL_LOCATION, item.id)).toBe(centralBefore + 12);
  });

  it('refuses a distribution to a deactivated branch', () => {
    let thrown: DomainError | null = null;
    try {
      createDistribution(request({ branchId: BRANCH_INACTIVE.id }), ownerActor(), database.clock);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('branch_inactive');
  });

  it('refuses a line for an item that is no longer active', () => {
    const inactive = itemByName('Cup Styrofoam 12 oz');
    setSupplyBalance(CENTRAL_LOCATION, inactive.id, 50);

    let thrown: DomainError | null = null;
    try {
      createDistribution(
        request({ lines: [{ supplyItemId: inactive.id, quantity: 1 }] }),
        ownerActor(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('validation_failed');
    expect(thrown?.fields).toEqual({ 'lines.0.supplyItemId': 'item_inactive' });
  });

  it('stores one distribution for a resent id and moves nothing a second time', () => {
    const item = itemByName('Tutup Gelas 16 oz');
    setSupplyBalance(CENTRAL_LOCATION, item.id, 80);
    const body = request({ lines: [{ supplyItemId: item.id, quantity: 10 }] });

    const first = createDistribution(body, ownerActor(), database.clock);
    const after = balanceOf(CENTRAL_LOCATION, item.id);
    const second = createDistribution(body, ownerActor(), database.clock);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.distribution.id).toBe(first.distribution.id);
    expect(balanceOf(CENTRAL_LOCATION, item.id)).toBe(after);
    expect(countRows('distributions', 'id = ?', body.id)).toBe(1);
  });

  it('counts one stock entry against the cap for each line', () => {
    const first = itemByName('Biji Kopi Arabika');
    const second = itemByName('Biji Kopi Robusta');
    setSupplyBalance(CENTRAL_LOCATION, first.id, 200);
    setSupplyBalance(CENTRAL_LOCATION, second.id, 200);
    const used = () =>
      (
        getSqlite()
          .prepare("SELECT used_count AS used FROM visitor_counters WHERE area = 'stock_entries'")
          .get() as { used: number }
      ).used;
    const before = used();

    createDistribution(
      request({
        lines: [
          { supplyItemId: first.id, quantity: 10 },
          { supplyItemId: second.id, quantity: 10 },
        ],
      }),
      ownerActor(),
      database.clock,
    );

    expect(used()).toBe(before + 2);
  });

  it('shows the stored distribution with the reference both ledgers carry', () => {
    const item = itemByName('Gula Aren Cair');
    setSupplyBalance(CENTRAL_LOCATION, item.id, 100);
    const { distribution } = createDistribution(
      request({ lines: [{ supplyItemId: item.id, quantity: 15 }] }),
      ownerActor(),
      database.clock,
    );

    const stored = getDistribution(EVERYWHERE, distribution.id);

    expect(stored.reference).toBe(distribution.id.slice(0, 8).toUpperCase());
    expect(stored.lines).toEqual([
      { supplyItemId: item.id, name: item.name, unit: 'millilitre', quantity: 15 },
    ]);
    expect(stored.itemCount).toBe(1);
  });
});

describe('who may read which location (FR-26, FR-41)', () => {
  it('shows the owner the central store and every branch, lowest balance first', () => {
    const monitor = getSupplyMonitor(resolveSupplyScope(ownerActor(), undefined), 'Pusat');

    expect(monitor.rows.length).toBeGreaterThan(0);
    expect(monitor.rows.some((row) => row.stockLocation === CENTRAL_LOCATION)).toBe(true);
    expect(monitor.rows.some((row) => row.branchId === BRANCH_B.id)).toBe(true);
    const lowFirst = monitor.rows.findIndex((row) => !row.isLowStock);
    expect(
      monitor.rows.slice(0, lowFirst === -1 ? undefined : lowFirst).every((row) => row.isLowStock),
    ).toBe(true);
  });

  it('shows the owner the central store alone when they ask for it', () => {
    const monitor = getSupplyMonitor(
      resolveSupplyScope(ownerActor(), CENTRAL_LOCATION_PARAM),
      'Pusat',
    );

    expect(monitor.rows.every((row) => row.stockLocation === CENTRAL_LOCATION)).toBe(true);
  });

  it('shows a staff session only its own branch, and never the central store', () => {
    const rows = getBranchSupplyStock(resolveSupplyScope(staffActorA(), undefined), 'Pusat');

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.branchId === BRANCH_A.id)).toBe(true);
  });

  it('answers not_found when a staff session asks for the central store', () => {
    expect(() => resolveSupplyScope(staffActorA(), CENTRAL_LOCATION_PARAM)).toThrow(DomainError);
  });

  it('answers not_found when a staff session asks for another branch', () => {
    expect(() => resolveSupplyScope(staffActorA(), BRANCH_B.id)).toThrow(DomainError);
  });

  it('answers not_found for the card of a location outside the scope', () => {
    const item = itemByName('Susu Segar');
    const scope = resolveSupplyScope(staffActorA(), undefined);

    expect(() => getSupplyCard(scope, CENTRAL, item.id, 1, 'Pusat')).toThrow(DomainError);
  });

  it('answers not_found for a distribution of another branch', () => {
    const scope = {
      includeCentral: false,
      branches: { kind: 'one' as const, branchId: BRANCH_A.id },
    };
    const other = getSqlite()
      .prepare('SELECT id FROM distributions WHERE branch_id = ? LIMIT 1')
      .get(BRANCH_B.id) as { id: string } | undefined;
    if (!other) {
      throw new Error('The seed has no distribution at branch B');
    }

    expect(() => getDistribution(scope, other.id)).toThrow(DomainError);
  });

  it('gives the card the balance, the unit and the ledger of one location', () => {
    const item = itemByName('Biji Kopi Arabika');
    const card = getSupplyCard(EVERYWHERE, CENTRAL, item.id, 1, 'Pusat');

    expect(card.item).toMatchObject({ id: item.id, name: item.name, unit: 'gram' });
    expect(card.location).toEqual({ key: CENTRAL_LOCATION, name: 'Pusat', isCentral: true });
    expect(card.quantityOnHand).toBe(balanceOf(CENTRAL_LOCATION, item.id));
    expect(card.movements.length).toBeGreaterThan(0);
    expect(card.movements[0].balanceAfter).toBe(card.quantityOnHand);
    expect(card.otherLocations.every((row) => row.supplyItemId === item.id)).toBe(true);
  });
});

describe('invariant S, as the reset checks it', () => {
  it('reports a distribution whose two halves no longer cancel', () => {
    const item = itemByName('Gelas Plastik 16 oz');
    setSupplyBalance(CENTRAL_LOCATION, item.id, 100);
    const { distribution } = createDistribution(
      {
        id: newId(),
        branchId: BRANCH_A.id,
        direction: 'to_branch',
        lines: [{ supplyItemId: item.id, quantity: 20 }],
      },
      ownerActor(),
      database.clock,
    );
    expect(findSupplyStockMismatches(getDb())).toEqual([]);

    // One extra arrival under the same reference, with the balance moved to match it: only
    // the distribution itself is now out of step, which is what this clause is for.
    const owner = getSqlite().prepare("SELECT id FROM users WHERE role = 'owner'").get() as {
      id: string;
    };
    getSqlite()
      .prepare(
        `INSERT INTO supply_stock_movements (stock_location, branch_id, supply_item_id, type,
           quantity_delta, reason, distribution_id, user_id, idempotency_key, created_at)
         VALUES (?, ?, ?, 'distribution_in', 5, NULL, ?, ?, NULL, ?)`,
      )
      .run(BRANCH_A.id, BRANCH_A.id, item.id, distribution.id, owner.id, Date.now());
    getSqlite()
      .prepare(
        `UPDATE supply_stock SET quantity_on_hand = quantity_on_hand + 5
          WHERE stock_location = ? AND supply_item_id = ?`,
      )
      .run(BRANCH_A.id, item.id);

    expect(findSupplyStockMismatches(getDb())).toEqual([
      expect.objectContaining({
        problem: 'distribution_halves_do_not_cancel',
        location: distribution.id,
        itemId: item.id,
        ledger: 5,
      }),
    ]);
  });

  it('reports a supply balance that disagrees with its own ledger', () => {
    const item = itemByName('Sirup Vanila');
    getSqlite()
      .prepare(
        `UPDATE supply_stock SET quantity_on_hand = quantity_on_hand + 3
          WHERE stock_location = ? AND supply_item_id = ?`,
      )
      .run(CENTRAL_LOCATION, item.id);

    expect(findSupplyStockMismatches(getDb())).toEqual([
      expect.objectContaining({
        problem: 'supply_balance_disagrees_with_ledger',
        location: CENTRAL_LOCATION,
        itemId: item.id,
      }),
    ]);
  });
});
