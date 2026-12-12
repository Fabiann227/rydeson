import { afterEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findLedgerMismatches } from '@/db/integrity';
import { COUNTER_AREAS } from '@/domain/errors';
import { businessDateOf, HOUR_MS } from '@/domain/time';
import {
  BRANCH_A,
  BRANCH_B,
  BRANCH_C,
  BRANCH_INACTIVE,
  countRows,
  productBySku,
  setupTestDatabase,
  TEST_TODAY,
  type TestDatabase,
} from '@/test/helpers';
import { runReset } from './reset';
import { generateSeed } from './seed/generate';

let database: TestDatabase;

afterEach(() => {
  database?.cleanup();
});

async function withSeed(historyDays = 2): Promise<TestDatabase> {
  database = await setupTestDatabase({ historyDays });
  return database;
}

describe('the hourly reset (FR-33, NFR-4)', () => {
  it('seeds four branches, five accounts and the whole catalogue', async () => {
    await withSeed();

    expect(countRows('branches')).toBe(4);
    expect(countRows('users')).toBe(5);
    expect(countRows('users', "role = 'owner'")).toBe(1);
    expect(countRows('branches', 'is_active = 0')).toBe(1);
    expect(countRows('users', 'is_active = 0')).toBe(1);
    expect(countRows('categories')).toBe(7);
    expect(countRows('products')).toBeGreaterThanOrEqual(36);
    expect(countRows('products', 'track_stock = 1')).toBe(14);
    // One balance row per (branch, tracked product) pair, the deactivated branch included.
    expect(countRows('product_stock')).toBe(4 * 14);
  });

  it('seeds every branch its own sales, with the branch code in the number', async () => {
    await withSeed();

    for (const branch of [BRANCH_A, BRANCH_B, BRANCH_C]) {
      expect(countRows('sales', 'branch_id = ?', branch.id)).toBeGreaterThan(0);
    }
    const number = getSqlite()
      .prepare('SELECT sale_number FROM sales WHERE branch_id = ? LIMIT 1')
      .get(BRANCH_A.id) as { sale_number: string };
    expect(number.sale_number).toMatch(/^DAG-\d{6}-\d{4}$/);
  });

  it('stops the deactivated branch trading before today and keeps its history', async () => {
    await withSeed(20);

    const latest = getSqlite()
      .prepare('SELECT MAX(business_date) AS last FROM sales WHERE branch_id = ?')
      .get(BRANCH_INACTIVE.id) as { last: string | null };
    expect(latest.last).not.toBeNull();
    expect(latest.last! < TEST_TODAY).toBe(true);
  });

  it('snapshots the HPP in force on every sale line, with the two seeded cost changes', async () => {
    await withSeed(40);

    const product = productBySku('KOP-001');
    const distinct = getSqlite()
      .prepare(
        `SELECT DISTINCT hpp_amount FROM sale_items WHERE product_id = ? ORDER BY hpp_amount`,
      )
      .all(product.id) as { hpp_amount: number }[];
    expect(distinct.map((row) => row.hpp_amount)).toEqual([5_500, 6_500]);
    expect(product.hpp_amount).toBe(6_500);
  });

  it('leaves every balance equal to its ledger (invariants P, S and C)', async () => {
    await withSeed(5);

    expect(findLedgerMismatches(getDb())).toEqual([]);
  });

  it('seeds a sample of the activity log, not one row per sale', async () => {
    await withSeed(5);

    const activity = countRows('activity_log');
    expect(activity).toBeGreaterThan(10);
    expect(activity).toBeLessThan(countRows('sales'));
  });

  it('sets every visitor counter back to 0 without inserting or deleting a row', async () => {
    const test = await withSeed();
    getSqlite().prepare("UPDATE visitor_counters SET used_count = 3 WHERE area = 'sales'").run();

    await test.reset();

    expect(countRows('visitor_counters')).toBe(COUNTER_AREAS.length);
    expect(countRows('visitor_counters', 'used_count = 0')).toBe(COUNTER_AREAS.length);
  });

  it('raises the transaction-number counter and never lowers it (ADR 0011)', async () => {
    const test = await withSeed();
    const before = getSqlite()
      .prepare('SELECT last_value FROM sale_sequences WHERE branch_id = ? AND business_date = ?')
      .get(BRANCH_A.id, TEST_TODAY) as { last_value: number };
    getSqlite()
      .prepare('UPDATE sale_sequences SET last_value = ? WHERE branch_id = ? AND business_date = ?')
      .run(before.last_value + 50, BRANCH_A.id, TEST_TODAY);

    await test.reset();

    const after = getSqlite()
      .prepare('SELECT last_value FROM sale_sequences WHERE branch_id = ? AND business_date = ?')
      .get(BRANCH_A.id, TEST_TODAY) as { last_value: number };
    expect(after.last_value).toBe(before.last_value + 50);
  });

  it('removes what a visitor created', async () => {
    const test = await withSeed();
    getSqlite()
      .prepare(
        `INSERT INTO categories (id, name, sort_order, created_at, updated_at)
         VALUES ('aaaaaaaa-0000-4000-8000-000000000001', 'Dibuat Pengunjung', 99, 0, 0)`,
      )
      .run();

    await test.reset();

    expect(countRows('categories', 'name = ?', 'Dibuat Pengunjung')).toBe(0);
  });

  it('is deterministic for a boundary: the same seed twice writes the same rows', async () => {
    const test = await withSeed();
    const before = getSqlite()
      .prepare('SELECT id, sale_number, total_amount FROM sales ORDER BY id')
      .all();

    await test.reset();

    expect(
      getSqlite().prepare('SELECT id, sale_number, total_amount FROM sales ORDER BY id').all(),
    ).toEqual(before);
  });

  it('records the run with its duration, rows and memory', async () => {
    const test = await withSeed();
    const result = await runReset(test.clock.now(), 'schedule', (boundary) =>
      generateSeed(boundary, { historyDays: 2 }),
    );

    expect(result.outcome).toBe('succeeded');
    expect(result.rowsWritten).toBeGreaterThan(100);
    expect(result.generateMs).toBeGreaterThanOrEqual(0);
    expect(result.transactionMs).toBeGreaterThanOrEqual(0);
    expect(result.residentMb).toBeGreaterThan(0);
    expect(countRows('reset_runs', "outcome = 'succeeded'")).toBeGreaterThanOrEqual(2);
  });

  it('leaves the previous data in place when the seed fails', async () => {
    const test = await withSeed();
    const salesBefore = countRows('sales');

    const result = await runReset(test.clock.now(), 'schedule', () => {
      throw new Error('deliberate seed failure');
    });

    expect(result.outcome).toBe('failed');
    expect(countRows('sales')).toBe(salesBefore);
    expect(countRows('reset_runs', "outcome = 'failed'")).toBe(1);
  });

  /**
   * Invariant C is checked **inside** the reset transaction, so a seed whose petty-cash
   * balance disagrees with its ledger — by one rupiah is enough — can never be committed.
   * The run fails, the previous data stays, and the failure is in the run history (NFR-4).
   */
  it('refuses a seed whose petty-cash balance disagrees with its ledger (invariant C)', async () => {
    const test = await withSeed();
    const expensesBefore = countRows('expenses');
    const depositsBefore = countRows('deposits');

    const result = await runReset(test.clock.now(), 'schedule', async (boundary) => {
      const seed = await generateSeed(boundary, { historyDays: 2 });
      seed.pettyCashAccounts[0].balanceAmount += 1;
      return seed;
    });

    expect(result.outcome).toBe('failed');
    expect(countRows('expenses')).toBe(expensesBefore);
    expect(countRows('deposits')).toBe(depositsBefore);
    expect(
      countRows(
        'reset_runs',
        "outcome = 'failed' AND error_message LIKE '%petty_cash_balance_disagrees_with_ledger%'",
      ),
    ).toBe(1);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });

  it('refuses a delete outside the reset, on every table that has the guard', async () => {
    await withSeed();
    // A BEFORE DELETE trigger fires per row, so only populated tables can be checked. Eight
    // tables have a legitimate delete outside the reset and no guard at all (`docs/database.md`).
    const guardedAndPopulated = [
      'sale_items',
      'product_stock_movements',
      'sales',
      'products',
      'activity_log',
      'users',
      'branches',
      'sale_sequences',
    ];

    for (const table of guardedAndPopulated) {
      expect(() => getSqlite().prepare(`DELETE FROM ${table}`).run()).toThrow();
    }
  });

  it('moves the business date forward when the boundary moves', async () => {
    const test = await withSeed();
    test.clock.advance(26 * HOUR_MS);

    await test.reset();

    const latest = getSqlite().prepare('SELECT MAX(business_date) AS last FROM sales').get() as {
      last: string;
    };
    expect(latest.last).toBe(businessDateOf(test.clock.now()));
  });
});
