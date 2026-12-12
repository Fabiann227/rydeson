/**
 * What the database itself refuses: every CHECK that carries a business rule, the partial
 * unique indexes, the immutability and no-delete triggers, and the guarded updates that keep
 * the three balances inside their range under concurrency.
 *
 * These tests deliberately use raw SQL on a real migrated file and no application service.
 * They are the proof that the rules hold even if a service forgets them, so they must not
 * depend on a service being correct — or on one existing yet.
 *
 * All fixture data is fictional and labelled (Demo).
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDatabase, getDb, getSqlite, openDatabase } from '@/db/client';
import {
  findLedgerMismatches,
  findPeopleMismatches,
  findPettyCashMismatches,
  findProductStockMismatches,
  findSupplyStockMismatches,
  RESET_DELETE_ORDER,
} from '@/db/integrity';
import { applyMigrations } from '@/db/migrate';

const DAGO = 'branch-dago';
const RIAU = 'branch-riau';
const OWNER = 'user-owner';
const STAFF_DAGO = 'user-staff-dago';
const STAFF_RIAU = 'user-staff-riau';
const TRACKED = 'prod-tracked';
const UNTRACKED = 'prod-untracked';
const MILK = 'sup-milk';
const TODAY = '2026-11-26';
/** 07.15 WIB on `TODAY`, and 22.05 WIB on it: instants inside the business date they carry. */
const CLOCK_IN_AT = 1795652100000;
const CLOCK_OUT_AT = 1795705500000;
const HASH = 'fake-hash-for-tests-not-a-real-bcrypt-value';

/**
 * Two branches, three accounts, one tracked and one untracked product, one supply item held
 * centrally and at one branch, two completed sales with their ledger movements, and one row
 * of every table a trigger or partial index is tested against.
 */
const FIXTURE = `
INSERT INTO shop_settings (id, business_name, city, timezone, currency, low_stock_default, created_at, updated_at)
VALUES (1, 'Toko Contoh Takar (Demo)', 'Bandung', 'Asia/Jakarta', 'IDR', 5, 0, 0);

INSERT INTO demo_state (id, last_reset_at, reset_in_progress, updated_at) VALUES (1, 0, 0, 0);

INSERT INTO branches (id, code, name, city, is_active, is_protected, tax_enabled, tax_rate_percent, created_at, updated_at) VALUES
  ('${DAGO}', 'DAG', 'Cabang Dago (Demo)', 'Bandung', 1, 1, 1, 11, 0, 0),
  ('${RIAU}', 'RIA', 'Cabang Riau (Demo)', 'Bandung', 1, 0, 0, 11, 0, 0);

INSERT INTO users (id, sign_in_name, display_name, role, branch_id, is_active, is_protected, password_hash, created_at, updated_at) VALUES
  ('${OWNER}', 'pemilik@example.com', 'Pemilik Demo', 'owner', NULL, 1, 1, '${HASH}', 0, 0),
  ('${STAFF_DAGO}', 'staf.dago@example.com', 'Staf Dago Demo', 'staff', '${DAGO}', 1, 1, '${HASH}', 0, 0),
  ('${STAFF_RIAU}', 'staf.riau@example.com', 'Staf Riau Demo', 'staff', '${RIAU}', 1, 0, '${HASH}', 0, 0);

INSERT INTO categories (id, name, sort_order, created_at, updated_at) VALUES ('cat-kopi', 'Kopi', 1, 0, 0);

INSERT INTO products (id, sku, name, category_id, price_amount, hpp_amount, hpp_source, currency, track_stock, low_stock_threshold, is_active, created_at, updated_at) VALUES
  ('${TRACKED}', 'KMS-002', 'Kopi Susu Botol (Demo)', 'cat-kopi', 15000, 6000, 'manual', 'IDR', 1, 5, 1, 0, 0),
  ('${UNTRACKED}', 'KOP-001', 'Kopi Hitam (Demo)', 'cat-kopi', 18000, 7000, 'manual', 'IDR', 0, NULL, 1, 0, 0);

INSERT INTO supply_items (id, name, unit, cost_per_unit_amount, low_stock_threshold, is_active, currency, created_at, updated_at) VALUES
  ('${MILK}', 'Susu Cair (Demo)', 'millilitre', 18, 100, 1, 'IDR', 0, 0);

INSERT INTO recipe_components (product_id, supply_item_id, quantity_per_unit, created_at, updated_at)
VALUES ('${TRACKED}', '${MILK}', 150, 0, 0);

INSERT INTO product_stock (branch_id, product_id, quantity_on_hand, updated_at) VALUES
  ('${DAGO}', '${TRACKED}', 8, 0),
  ('${RIAU}', '${TRACKED}', 3, 0);

INSERT INTO supply_stock (stock_location, supply_item_id, branch_id, quantity_on_hand, updated_at) VALUES
  ('central', '${MILK}', NULL, 4900, 0),
  ('${DAGO}', '${MILK}', '${DAGO}', 500, 0);

INSERT INTO petty_cash_accounts (branch_id, balance_amount, updated_at) VALUES
  ('${DAGO}', 200000, 0),
  ('${RIAU}', 100000, 0);

INSERT INTO petty_cash_entries (branch_id, kind, amount_delta, expense_id, note, user_id, idempotency_key, created_at) VALUES
  ('${DAGO}', 'top_up', 200000, NULL, 'Pengisian awal (demo)', '${OWNER}', 'topup-dago-0001', 0),
  ('${RIAU}', 'top_up', 100000, NULL, 'Pengisian awal (demo)', '${OWNER}', 'topup-riau-0001', 0);

INSERT INTO promos (id, name, terms, rule_type, rule_value, starts_on, ends_on, max_claims, is_active, created_at, updated_at)
VALUES ('promo-1', 'Promo Hemat Demo', 'Berlaku untuk seluruh pembelian pada jam tertentu.', 'percent', 10, '2026-11-01', '2026-12-31', 100, 1, 0, 0);

INSERT INTO promo_branches (promo_id, branch_id) VALUES ('promo-1', '${DAGO}');

INSERT INTO sales (id, sale_number, branch_id, business_date, completed_at, completed_by_id, status,
  subtotal_amount, discount_type, discount_value, discount_amount, promo_id, promo_discount_amount,
  tax_rate_percent, tax_amount, total_amount, currency, payment_method, amount_received, change_amount,
  voided_at, voided_by_id, void_reason, created_at, updated_at) VALUES
  ('sale-1', 'DAG-261126-0001', '${DAGO}', '${TODAY}', 1000, '${STAFF_DAGO}', 'completed',
   15000, NULL, NULL, 0, NULL, 0, 11, 1650, 16650, 'IDR', 'cash', 20000, 3350, NULL, NULL, NULL, 1000, 1000),
  ('sale-2', 'DAG-261126-0002', '${DAGO}', '${TODAY}', 2000, '${STAFF_DAGO}', 'completed',
   15000, NULL, NULL, 0, 'promo-1', 1500, 11, 1485, 14985, 'IDR', 'cash', 15000, 15, NULL, NULL, NULL, 2000, 2000);

INSERT INTO sale_items (sale_id, line_number, product_id, product_name, product_sku, category_name,
  unit_price_amount, hpp_amount, quantity, line_total_amount, created_at) VALUES
  ('sale-1', 1, '${TRACKED}', 'Kopi Susu Botol (Demo)', 'KMS-002', 'Kopi', 15000, 6000, 1, 15000, 1000),
  ('sale-2', 1, '${TRACKED}', 'Kopi Susu Botol (Demo)', 'KMS-002', 'Kopi', 15000, 6000, 1, 15000, 2000);

INSERT INTO promo_claims (promo_id, branch_id, sale_id, user_id, discount_amount, created_at)
VALUES ('promo-1', '${DAGO}', 'sale-2', '${STAFF_DAGO}', 1500, 2000);

INSERT INTO sale_sequences (branch_id, business_date, last_value, updated_at)
VALUES ('${DAGO}', '${TODAY}', 2, 2000);

INSERT INTO distributions (id, direction, branch_id, created_by_id, created_at)
VALUES ('dist-1', 'to_branch', '${DAGO}', '${OWNER}', 500);

INSERT INTO distribution_lines (distribution_id, supply_item_id, quantity, created_at)
VALUES ('dist-1', '${MILK}', 100, 500);

INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, reason, sale_id, stock_count_id, user_id, idempotency_key, created_at) VALUES
  ('${DAGO}', '${TRACKED}', 'stock_in', 10, NULL, NULL, NULL, '${OWNER}', 'opening-dago-0001', 100),
  ('${RIAU}', '${TRACKED}', 'stock_in', 3, NULL, NULL, NULL, '${OWNER}', 'opening-riau-0001', 100),
  ('${DAGO}', '${TRACKED}', 'sale', -1, NULL, 'sale-1', NULL, '${STAFF_DAGO}', NULL, 1000),
  ('${DAGO}', '${TRACKED}', 'sale', -1, NULL, 'sale-2', NULL, '${STAFF_DAGO}', NULL, 2000);

INSERT INTO supply_stock_movements (stock_location, branch_id, supply_item_id, type, quantity_delta, reason, distribution_id, user_id, idempotency_key, created_at) VALUES
  ('central', NULL, '${MILK}', 'stock_in', 5000, NULL, NULL, '${OWNER}', 'central-in-0001', 100),
  ('${DAGO}', '${DAGO}', '${MILK}', 'stock_in', 400, NULL, NULL, '${OWNER}', 'dago-in-0001', 100),
  ('central', NULL, '${MILK}', 'distribution_out', -100, NULL, 'dist-1', '${OWNER}', NULL, 500),
  ('${DAGO}', '${DAGO}', '${MILK}', 'distribution_in', 100, NULL, 'dist-1', '${OWNER}', NULL, 500);

INSERT INTO stock_counts (id, branch_id, business_date, status, submitted_by_id, submitted_at, settled_by_id, settled_at, created_at, updated_at)
VALUES ('count-1', '${RIAU}', '${TODAY}', 'pending', '${STAFF_RIAU}', 3000, NULL, NULL, 3000, 3000);

INSERT INTO stock_count_lines (stock_count_id, product_id, counted_quantity, recorded_quantity, variance, decision, movement_id, created_at, updated_at)
VALUES ('count-1', '${TRACKED}', 3, 3, 0, 'pending', NULL, 3000, 3000);

INSERT INTO expenses (id, branch_id, business_date, category, amount, source, note, status,
  recorded_by_id, recorded_at, voided_by_id, voided_at, void_reason, created_at, updated_at)
VALUES ('exp-1', '${DAGO}', '${TODAY}', 'ingredients', 50000, 'till', 'Belanja harian (demo)', 'recorded',
  '${STAFF_DAGO}', 4000, NULL, NULL, NULL, 4000, 4000);

INSERT INTO deposits (id, branch_id, business_date, amount, note, status, expected_cash_amount,
  variance_amount, surplus_reason, reject_reason, submitted_by_id, submitted_at, decided_by_id, decided_at, created_at, updated_at)
VALUES ('dep-1', '${DAGO}', '${TODAY}', 100000, '', 'submitted', 100000, 0, NULL, NULL, '${STAFF_DAGO}', 5000, NULL, NULL, 5000, 5000);

-- 07.15 WIB on ${TODAY}. The instant has to agree with the business date beside it
-- (invariant A), so this one row cannot use the synthetic epoch values the rest of the
-- fixture does.
INSERT INTO attendance_records (id, branch_id, staff_user_id, business_date, kind, recorded_at, photo_marker, created_at)
VALUES ('att-1', '${DAGO}', '${STAFF_DAGO}', '${TODAY}', 'clock_in', ${CLOCK_IN_AT}, 'foto_simulasi', ${CLOCK_IN_AT});

INSERT INTO staff_notes (id, branch_id, author_user_id, body, read_by_id, read_at, created_at, updated_at)
VALUES ('note-1', '${DAGO}', '${STAFF_DAGO}', 'Mesin kopi perlu dibersihkan besok pagi.', NULL, NULL, 7000, 7000);

INSERT INTO activity_log (actor_user_id, actor_role, branch_id, action, record_kind, record_id, created_at)
VALUES ('${STAFF_DAGO}', 'staff', '${DAGO}', 'sale_completed', 'sale', 'sale-1', 1000);

INSERT INTO message_outbox (event, branch_id, recipient_role, recipient_label, locale, message_text, status, reference_kind, reference_id, created_at)
VALUES ('deposit_submitted', '${DAGO}', 'owner', 'Pemilik', 'id', 'Setoran kas Cabang Dago (Demo) menunggu konfirmasi.', 'not_sent', 'deposit', 'dep-1', 5000);
`;

let directory: string;

beforeAll(() => {
  directory = mkdtempSync(path.join(tmpdir(), 'takar-pos-constraints-'));
  const { orm } = openDatabase(path.join(directory, 'pos.db'), { deleteExisting: true });
  applyMigrations(orm);
  getSqlite().exec(FIXTURE);
});

afterAll(() => {
  closeDatabase();
  rmSync(directory, { recursive: true, force: true });
});

/** Runs a statement; the returned thunk is what `expect(...).toThrow()` needs. */
const run =
  (query: string, ...parameters: unknown[]) =>
  () =>
    getSqlite()
      .prepare(query)
      .run(...parameters);

const value = <T>(query: string, ...parameters: unknown[]): T =>
  getSqlite()
    .prepare(query)
    .pluck()
    .get(...parameters) as T;

const changes = (query: string, ...parameters: unknown[]): number =>
  getSqlite()
    .prepare(query)
    .run(...parameters).changes;

/** What the hourly reset does: deletes become possible while the flag is set. */
function withinResetBypass(work: () => void): void {
  getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
  try {
    work();
  } finally {
    getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();
  }
}

const stockAt = (branchId: string) =>
  value<number>(
    'SELECT quantity_on_hand FROM product_stock WHERE branch_id = ? AND product_id = ?',
    branchId,
    TRACKED,
  );

/* -------------------------------------------------------------------------- */

describe('the migrations build the whole schema from empty', () => {
  it('creates thirty-two tables', () => {
    expect(
      value<number>(
        "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> '__drizzle_migrations'",
      ),
    ).toBe(32);
  });

  it('creates every trigger of the custom migration', () => {
    expect(value<number>("SELECT count(*) FROM sqlite_master WHERE type = 'trigger'")).toBe(47);
  });

  it('creates the fourteen capped areas with the caps of architecture 10.3', () => {
    const caps = getSqlite()
      .prepare('SELECT area, cap_count FROM visitor_counters ORDER BY area')
      .all();
    expect(caps).toEqual([
      { area: 'attendance', cap_count: 500 },
      { area: 'branches', cap_count: 8 },
      { area: 'categories', cap_count: 30 },
      { area: 'deposits', cap_count: 200 },
      { area: 'expenses', cap_count: 500 },
      { area: 'notes', cap_count: 200 },
      { area: 'products', cap_count: 200 },
      { area: 'promo_claims', cap_count: 2000 },
      { area: 'promos', cap_count: 50 },
      { area: 'sales', cap_count: 2000 },
      { area: 'staff_accounts', cap_count: 24 },
      { area: 'stock_counts', cap_count: 200 },
      { area: 'stock_entries', cap_count: 2000 },
      { area: 'supply_items', cap_count: 100 },
    ]);
  });

  it('names every table of the reset delete order', () => {
    const missing = RESET_DELETE_ORDER.filter(
      (table) =>
        value<number>(
          "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = ?",
          table,
        ) === 0,
    );
    expect(missing).toEqual([]);
  });

  it('has no column anywhere that could hold an image or a telephone number (NFR-7, NFR-15)', () => {
    const columns = getSqlite()
      .prepare(
        `SELECT m.name AS tableName, i.name AS columnName
           FROM sqlite_master AS m
           JOIN pragma_table_info(m.name) AS i
          WHERE m.type = 'table'
            AND (lower(i.name) LIKE '%image%' OR lower(i.name) LIKE '%picture%'
              OR lower(i.name) LIKE '%foto%' OR lower(i.name) LIKE '%photo_data%'
              OR lower(i.name) LIKE '%phone%' OR lower(i.name) LIKE '%telepon%'
              OR lower(i.name) LIKE '%whatsapp%' OR lower(i.name) LIKE '%msisdn%')`,
      )
      .all();
    expect(columns).toEqual([]);
  });
});

describe('the ledger and people invariants', () => {
  it('holds for a consistent database', () => {
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });

  it('reports a branch balance that disagrees with its ledger (invariant P)', () => {
    getSqlite()
      .prepare(
        'UPDATE product_stock SET quantity_on_hand = 7 WHERE branch_id = ? AND product_id = ?',
      )
      .run(DAGO, TRACKED);

    expect(findProductStockMismatches(getDb())).toEqual([
      {
        problem: 'product_balance_disagrees_with_ledger',
        location: DAGO,
        itemId: TRACKED,
        balance: 7,
        ledger: 8,
      },
    ]);

    getSqlite()
      .prepare(
        'UPDATE product_stock SET quantity_on_hand = 8 WHERE branch_id = ? AND product_id = ?',
      )
      .run(DAGO, TRACKED);
  });

  it('reports a movement for an untracked product (invariant P)', () => {
    getSqlite()
      .prepare(
        "INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, user_id, created_at) VALUES (?, ?, 'stock_in', 5, ?, 9000)",
      )
      .run(DAGO, UNTRACKED, OWNER);

    expect(findProductStockMismatches(getDb()).map((row) => row.problem)).toEqual([
      'product_movement_for_untracked_product',
      'product_movement_without_balance_row',
    ]);

    withinResetBypass(() => {
      getSqlite()
        .prepare('DELETE FROM product_stock_movements WHERE product_id = ?')
        .run(UNTRACKED);
    });
    expect(findProductStockMismatches(getDb())).toEqual([]);
  });

  it('reports a supply balance that disagrees with its ledger (invariant S)', () => {
    getSqlite()
      .prepare("UPDATE supply_stock SET quantity_on_hand = 4800 WHERE stock_location = 'central'")
      .run();

    expect(findSupplyStockMismatches(getDb())).toEqual([
      {
        problem: 'supply_balance_disagrees_with_ledger',
        location: 'central',
        itemId: MILK,
        balance: 4800,
        ledger: 4900,
      },
    ]);

    getSqlite()
      .prepare("UPDATE supply_stock SET quantity_on_hand = 4900 WHERE stock_location = 'central'")
      .run();
  });

  it('reports a petty-cash balance that disagrees with its ledger (invariant C)', () => {
    getSqlite()
      .prepare('UPDATE petty_cash_accounts SET balance_amount = 150000 WHERE branch_id = ?')
      .run(DAGO);

    expect(findPettyCashMismatches(getDb())).toEqual([
      {
        problem: 'petty_cash_balance_disagrees_with_ledger',
        location: DAGO,
        itemId: '-',
        balance: 150000,
        ledger: 200000,
      },
    ]);

    getSqlite()
      .prepare('UPDATE petty_cash_accounts SET balance_amount = 200000 WHERE branch_id = ?')
      .run(DAGO);
  });

  /**
   * Slice 3's three clauses, which tie the ledger to the expenses that caused it. Each case
   * leaves the balance in agreement with the ledger, so exactly one clause fires and the
   * query is shown to catch that one thing.
   */
  it('reports a petty-cash expense with no ledger row (invariant C)', () => {
    getSqlite()
      .prepare(
        `INSERT INTO expenses (id, branch_id, business_date, category, amount, source, note,
           status, recorded_by_id, recorded_at, created_at, updated_at)
         VALUES ('exp-pc-1', ?, ?, 'other', 30000, 'petty_cash', 'Tanpa buku besar (demo)',
           'recorded', ?, 7000, 7000, 7000)`,
      )
      .run(DAGO, TODAY, STAFF_DAGO);

    expect(findPettyCashMismatches(getDb())).toEqual([
      {
        problem: 'petty_cash_expense_without_entry',
        location: DAGO,
        itemId: 'exp-pc-1',
        balance: null,
        ledger: -30000,
      },
    ]);

    withinResetBypass(() => {
      getSqlite().prepare("DELETE FROM expenses WHERE id = 'exp-pc-1'").run();
    });
    expect(findPettyCashMismatches(getDb())).toEqual([]);
  });

  it('reports a voided petty-cash expense with no reversal (invariant C)', () => {
    const sqlite = getSqlite();
    sqlite
      .prepare(
        `INSERT INTO expenses (id, branch_id, business_date, category, amount, source, note,
           status, recorded_by_id, recorded_at, voided_by_id, voided_at, void_reason,
           created_at, updated_at)
         VALUES ('exp-pc-2', ?, ?, 'other', 40000, 'petty_cash', 'Dibatalkan (demo)', 'void',
           ?, 7000, ?, 8000, 'Dicatat dua kali (demo)', 7000, 8000)`,
      )
      .run(DAGO, TODAY, STAFF_DAGO, OWNER);
    sqlite
      .prepare(
        `INSERT INTO petty_cash_entries (branch_id, kind, amount_delta, expense_id, note,
           user_id, idempotency_key, created_at)
         VALUES (?, 'expense', -40000, 'exp-pc-2', 'Dibatalkan (demo)', ?, NULL, 7000)`,
      )
      .run(DAGO, STAFF_DAGO);
    sqlite
      .prepare('UPDATE petty_cash_accounts SET balance_amount = 160000 WHERE branch_id = ?')
      .run(DAGO);

    expect(findPettyCashMismatches(getDb()).map((row) => row.problem)).toEqual([
      'voided_petty_cash_expense_without_reversal',
    ]);

    withinResetBypass(() => {
      sqlite.prepare("DELETE FROM petty_cash_entries WHERE expense_id = 'exp-pc-2'").run();
      sqlite.prepare("DELETE FROM expenses WHERE id = 'exp-pc-2'").run();
    });
    sqlite
      .prepare('UPDATE petty_cash_accounts SET balance_amount = 200000 WHERE branch_id = ?')
      .run(DAGO);
    expect(findPettyCashMismatches(getDb())).toEqual([]);
  });

  it('reports a ledger row for an expense paid from the till (invariant C)', () => {
    const sqlite = getSqlite();
    sqlite
      .prepare(
        `INSERT INTO petty_cash_entries (branch_id, kind, amount_delta, expense_id, note,
           user_id, idempotency_key, created_at)
         VALUES (?, 'expense', -50000, 'exp-1', 'Sumber salah (demo)', ?, NULL, 7000)`,
      )
      .run(DAGO, STAFF_DAGO);
    sqlite
      .prepare('UPDATE petty_cash_accounts SET balance_amount = 150000 WHERE branch_id = ?')
      .run(DAGO);

    expect(findPettyCashMismatches(getDb()).map((row) => row.problem)).toEqual([
      'petty_cash_entry_for_till_expense',
    ]);

    withinResetBypass(() => {
      sqlite.prepare("DELETE FROM petty_cash_entries WHERE expense_id = 'exp-1'").run();
    });
    sqlite
      .prepare('UPDATE petty_cash_accounts SET balance_amount = 200000 WHERE branch_id = ?')
      .run(DAGO);
    expect(findPettyCashMismatches(getDb())).toEqual([]);
  });
});

describe('branch stock stays inside its range (FR-16, FR-24)', () => {
  it('refuses a negative branch balance', () => {
    expect(run('UPDATE product_stock SET quantity_on_hand = -1 WHERE branch_id = ?', DAGO)).toThrow(
      /product_stock_quantity_check/,
    );
  });

  it('refuses a balance above the ceiling', () => {
    expect(
      run('UPDATE product_stock SET quantity_on_hand = 100000000 WHERE branch_id = ?', DAGO),
    ).toThrow(/product_stock_quantity_check/);
  });

  it('refuses a fractional balance', () => {
    expect(
      run('UPDATE product_stock SET quantity_on_hand = 1.5 WHERE branch_id = ?', DAGO),
    ).toThrow(/product_stock_quantity_check/);
  });

  it('refuses a balance row for an untracked product', () => {
    expect(
      run(
        'INSERT INTO product_stock (branch_id, product_id, quantity_on_hand, updated_at) VALUES (?, ?, 0, 0)',
        RIAU,
        UNTRACKED,
      ),
    ).not.toThrow();
    // The schema cannot express it, so the invariant query is the guard; prove both.
    expect(findProductStockMismatches(getDb()).map((row) => row.problem)).toEqual([
      'product_balance_row_for_untracked_product',
    ]);
    withinResetBypass(() => {
      getSqlite().prepare('DELETE FROM product_stock WHERE product_id = ?').run(UNTRACKED);
    });
  });

  it('refuses a second balance row for the same branch and product', () => {
    expect(
      run(
        'INSERT INTO product_stock (branch_id, product_id, quantity_on_hand, updated_at) VALUES (?, ?, 1, 0)',
        DAGO,
        TRACKED,
      ),
    ).toThrow(/UNIQUE/);
  });
});

describe('the guarded decrement (architecture 6.5)', () => {
  it('changes no row when the branch has too little stock', () => {
    const affected = changes(
      'UPDATE product_stock SET quantity_on_hand = quantity_on_hand - 20, updated_at = 1 WHERE branch_id = ? AND product_id = ? AND quantity_on_hand - 20 >= 0',
      DAGO,
      TRACKED,
    );
    expect(affected).toBe(0);
    expect(stockAt(DAGO)).toBe(8);
  });

  it('changes no row when the (branch, product) pair has no balance row', () => {
    const affected = changes(
      'UPDATE product_stock SET quantity_on_hand = quantity_on_hand - 1, updated_at = 1 WHERE branch_id = ? AND product_id = ? AND quantity_on_hand - 1 >= 0',
      RIAU,
      UNTRACKED,
    );
    expect(affected).toBe(0);
  });

  it('decrements one branch without touching another branch of the same product', () => {
    const affected = changes(
      'UPDATE product_stock SET quantity_on_hand = quantity_on_hand - 3, updated_at = 1 WHERE branch_id = ? AND product_id = ? AND quantity_on_hand - 3 >= 0',
      DAGO,
      TRACKED,
    );
    expect(affected).toBe(1);
    expect(stockAt(DAGO)).toBe(5);
    expect(stockAt(RIAU)).toBe(3);

    getSqlite()
      .prepare(
        'UPDATE product_stock SET quantity_on_hand = 8 WHERE branch_id = ? AND product_id = ?',
      )
      .run(DAGO, TRACKED);
  });

  it('guards the central supply balance with the same statement shape', () => {
    const affected = changes(
      "UPDATE supply_stock SET quantity_on_hand = quantity_on_hand - 99999, updated_at = 1 WHERE stock_location = 'central' AND supply_item_id = ? AND quantity_on_hand - 99999 >= 0",
      MILK,
    );
    expect(affected).toBe(0);
    expect(
      value<number>("SELECT quantity_on_hand FROM supply_stock WHERE stock_location = 'central'"),
    ).toBe(4900);
  });

  it('guards the petty-cash balance with the same statement shape', () => {
    const affected = changes(
      'UPDATE petty_cash_accounts SET balance_amount = balance_amount - 500000, updated_at = 1 WHERE branch_id = ? AND balance_amount - 500000 >= 0',
      DAGO,
    );
    expect(affected).toBe(0);
    expect(
      value<number>('SELECT balance_amount FROM petty_cash_accounts WHERE branch_id = ?', DAGO),
    ).toBe(200000);
  });

  it('refuses a negative petty-cash balance even without the guard', () => {
    expect(
      run('UPDATE petty_cash_accounts SET balance_amount = -1 WHERE branch_id = ?', DAGO),
    ).toThrow(/petty_cash_accounts_balance_check/);
  });

  it('refuses a negative supply balance even without the guard', () => {
    expect(
      run("UPDATE supply_stock SET quantity_on_hand = -1 WHERE stock_location = 'central'"),
    ).toThrow(/supply_stock_quantity_check/);
  });
});

describe('the transaction-number sequence (ADR 0011)', () => {
  it('increments inside the sale transaction and returns the new value', () => {
    const next = value<number>(
      `INSERT INTO sale_sequences (branch_id, business_date, last_value, updated_at)
       VALUES (?, ?, 1, 1) ON CONFLICT (branch_id, business_date)
       DO UPDATE SET last_value = last_value + 1, updated_at = 1 RETURNING last_value`,
      DAGO,
      TODAY,
    );
    expect(next).toBe(3);
  });

  it('starts a branch and date that has no row at 1', () => {
    const next = value<number>(
      `INSERT INTO sale_sequences (branch_id, business_date, last_value, updated_at)
       VALUES (?, ?, 1, 1) ON CONFLICT (branch_id, business_date)
       DO UPDATE SET last_value = last_value + 1, updated_at = 1 RETURNING last_value`,
      RIAU,
      TODAY,
    );
    expect(next).toBe(1);
  });

  it('is raised, never lowered, by the reset', () => {
    const raise = `UPDATE sale_sequences SET last_value = MAX(last_value, ?), updated_at = 1 WHERE branch_id = ? AND business_date = ?`;
    getSqlite().prepare(raise).run(2, DAGO, TODAY);
    expect(
      value<number>(
        'SELECT last_value FROM sale_sequences WHERE branch_id = ? AND business_date = ?',
        DAGO,
        TODAY,
      ),
    ).toBe(3);

    getSqlite().prepare(raise).run(40, DAGO, TODAY);
    expect(
      value<number>(
        'SELECT last_value FROM sale_sequences WHERE branch_id = ? AND business_date = ?',
        DAGO,
        TODAY,
      ),
    ).toBe(40);
  });

  it('refuses a counter above 99.999', () => {
    expect(run('UPDATE sale_sequences SET last_value = 100000 WHERE branch_id = ?', DAGO)).toThrow(
      /sale_sequences_last_value_check/,
    );
  });

  it('refuses a transaction number that is not CODE-YYMMDD-NNNN', () => {
    expect(
      run(
        `INSERT INTO sales (id, sale_number, branch_id, business_date, completed_at, completed_by_id,
           status, subtotal_amount, discount_amount, promo_discount_amount, tax_amount, total_amount,
           currency, payment_method, amount_received, change_amount, created_at, updated_at)
         VALUES ('sale-test', 'dag-261126-1', '${DAGO}', '${TODAY}', 1, '${STAFF_DAGO}',
           'completed', 10000, 0, 0, 0, 10000, 'IDR', 'cash', 10000, 0, 1, 1)`,
      ),
    ).toThrow(/sales_sale_number_check/);
  });
});

describe('partial unique indexes: one live record per branch and date', () => {
  it('refuses a second pending count for one branch and business date', () => {
    expect(
      run(
        "INSERT INTO stock_counts (id, branch_id, business_date, status, submitted_by_id, submitted_at, created_at, updated_at) VALUES ('count-2', ?, ?, 'pending', ?, 1, 1, 1)",
        RIAU,
        TODAY,
        STAFF_RIAU,
      ),
    ).toThrow(/UNIQUE/);
  });

  it('accepts a settled count beside a pending one for the same branch and date', () => {
    expect(
      run(
        "INSERT INTO stock_counts (id, branch_id, business_date, status, submitted_by_id, submitted_at, settled_by_id, settled_at, created_at, updated_at) VALUES ('count-3', ?, ?, 'settled', ?, 1, ?, 2, 1, 2)",
        RIAU,
        TODAY,
        STAFF_RIAU,
        OWNER,
      ),
    ).not.toThrow();
  });

  it('refuses a second submitted deposit for one branch and business date', () => {
    expect(
      run(
        "INSERT INTO deposits (id, branch_id, business_date, amount, note, status, expected_cash_amount, variance_amount, submitted_by_id, submitted_at, created_at, updated_at) VALUES ('dep-2', ?, ?, 100000, '', 'submitted', 100000, 0, ?, 1, 1, 1)",
        DAGO,
        TODAY,
        STAFF_DAGO,
      ),
    ).toThrow(/UNIQUE/);
  });

  it('accepts a rejected deposit beside a live one for the same branch and date', () => {
    expect(
      run(
        "INSERT INTO deposits (id, branch_id, business_date, amount, note, status, expected_cash_amount, variance_amount, reject_reason, submitted_by_id, submitted_at, decided_by_id, decided_at, created_at, updated_at) VALUES ('dep-3', ?, ?, 90000, '', 'rejected', 100000, -10000, 'short', ?, 1, ?, 2, 1, 2)",
        DAGO,
        TODAY,
        STAFF_DAGO,
        OWNER,
      ),
    ).not.toThrow();
  });

  it('refuses a second owner account', () => {
    expect(
      run(
        "INSERT INTO users (id, sign_in_name, display_name, role, branch_id, is_active, is_protected, password_hash, created_at, updated_at) VALUES ('user-owner-2', 'pemilik2@example.com', 'Pemilik Dua', 'owner', NULL, 1, 0, ?, 0, 0)",
        HASH,
      ),
    ).toThrow(/UNIQUE/);
  });

  it('accepts another staff account at a branch', () => {
    expect(
      run(
        "INSERT INTO users (id, sign_in_name, display_name, role, branch_id, is_active, is_protected, password_hash, created_at, updated_at) VALUES ('user-staff-3', 'staf3@example.com', 'Staf Tiga Demo', 'staff', ?, 1, 0, ?, 0, 0)",
        RIAU,
        HASH,
      ),
    ).not.toThrow();
  });

  it('refuses a sign-in name that differs only in case', () => {
    expect(
      run(
        "INSERT INTO users (id, sign_in_name, display_name, role, branch_id, is_active, is_protected, password_hash, created_at, updated_at) VALUES ('user-staff-4', 'STAF.DAGO@EXAMPLE.COM', 'Staf Empat', 'staff', ?, 1, 0, ?, 0, 0)",
        RIAU,
        HASH,
      ),
    ).toThrow(/users_sign_in_name_check|UNIQUE/);
  });

  it('refuses a second clock-in for one staff member, date and kind', () => {
    expect(
      run(
        "INSERT INTO attendance_records (id, branch_id, staff_user_id, business_date, kind, recorded_at, photo_marker, created_at) VALUES ('att-2', ?, ?, ?, 'clock_in', 1, 'tanpa_foto', 1)",
        DAGO,
        STAFF_DAGO,
        TODAY,
      ),
    ).toThrow(/UNIQUE/);
  });

  it('refuses a second branch name that differs only in case', () => {
    expect(
      run(
        "INSERT INTO branches (id, code, name, city, is_active, is_protected, tax_enabled, tax_rate_percent, created_at, updated_at) VALUES ('branch-x', 'XXX', 'cabang dago (demo)', 'Bandung', 1, 0, 0, 11, 0, 0)",
      ),
    ).toThrow(/UNIQUE/);
  });

  it('refuses a duplicate branch code', () => {
    expect(
      run(
        "INSERT INTO branches (id, code, name, city, is_active, is_protected, tax_enabled, tax_rate_percent, created_at, updated_at) VALUES ('branch-y', 'DAG', 'Cabang Lain (Demo)', 'Bandung', 1, 0, 0, 11, 0, 0)",
      ),
    ).toThrow(/UNIQUE/);
  });

  it('refuses a second claim for one sale', () => {
    expect(
      run(
        "INSERT INTO promo_claims (promo_id, branch_id, sale_id, user_id, discount_amount, created_at) VALUES ('promo-1', ?, 'sale-2', ?, 1500, 1)",
        DAGO,
        STAFF_DAGO,
      ),
    ).toThrow(/UNIQUE/);
  });

  it('refuses a second movement of the same type for one product of one sale', () => {
    expect(
      run(
        "INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, sale_id, user_id, created_at) VALUES (?, ?, 'sale', -1, 'sale-1', ?, 1)",
        DAGO,
        TRACKED,
        STAFF_DAGO,
      ),
    ).toThrow(/UNIQUE/);
  });

  it('refuses a replayed stock entry with the same idempotency key', () => {
    expect(
      run(
        "INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, user_id, idempotency_key, created_at) VALUES (?, ?, 'stock_in', 1, ?, 'opening-dago-0001', 1)",
        DAGO,
        TRACKED,
        OWNER,
      ),
    ).toThrow(/UNIQUE/);
  });
});

describe('sales: the stored arithmetic cannot be inconsistent (FR-11 to FR-18)', () => {
  const insertSale = (columns: string, values: string) =>
    run(
      `INSERT INTO sales (id, sale_number, branch_id, business_date, completed_at, completed_by_id,
         status, subtotal_amount, discount_amount, promo_discount_amount, tax_amount, total_amount,
         currency, payment_method, amount_received, change_amount, created_at, updated_at${columns})
       VALUES ('sale-test', 'DAG-261126-9999', '${DAGO}', '${TODAY}', 1, '${STAFF_DAGO}',
         'completed', ${values})`,
    );

  it('refuses a total that is not subtotal minus discounts plus tax', () => {
    expect(insertSale('', "10000, 0, 0, 0, 9999, 'IDR', 'cash', 10000, 0, 1, 1")).toThrow(
      /sales_total_check/,
    );
  });

  it('refuses change that is not received minus total', () => {
    expect(insertSale('', "10000, 0, 0, 0, 10000, 'IDR', 'cash', 15000, 0, 1, 1")).toThrow(
      /sales_payment_check/,
    );
  });

  it('refuses a payment smaller than the total', () => {
    expect(insertSale('', "10000, 0, 0, 0, 10000, 'IDR', 'cash', 9000, 0, 1, 1")).toThrow(
      /sales_payment_check/,
    );
  });

  it('refuses a simulated QRIS payment that is not exact', () => {
    expect(insertSale('', "10000, 0, 0, 0, 10000, 'IDR', 'qris_sim', 15000, 5000, 1, 1")).toThrow(
      /sales_payment_check/,
    );
  });

  it('refuses tax without a stored tax rate', () => {
    expect(insertSale('', "10000, 0, 0, 1100, 11100, 'IDR', 'cash', 11100, 0, 1, 1")).toThrow(
      /sales_tax_check/,
    );
  });

  it('refuses a tax rate above 25 per cent', () => {
    expect(
      insertSale(
        ', tax_rate_percent',
        "10000, 0, 0, 2600, 12600, 'IDR', 'cash', 12600, 0, 1, 1, 26",
      ),
    ).toThrow(/sales_tax_check/);
  });

  it('refuses a manual discount and a promo discount on the same sale (FR-7)', () => {
    expect(
      insertSale(
        ', discount_type, discount_value, promo_id',
        "10000, 1000, 500, 0, 8500, 'IDR', 'cash', 8500, 0, 1, 1, 'amount', 1000, 'promo-1'",
      ),
    ).toThrow(/sales_promo_check/);
  });

  it('refuses a promo discount without a promo', () => {
    expect(insertSale('', "10000, 0, 500, 0, 9500, 'IDR', 'cash', 9500, 0, 1, 1")).toThrow(
      /sales_promo_check/,
    );
  });

  it('refuses a discount amount without a discount type', () => {
    expect(insertSale('', "10000, 1000, 0, 0, 9000, 'IDR', 'cash', 9000, 0, 1, 1")).toThrow(
      /sales_discount_amount_check/,
    );
  });

  it('refuses a discount larger than the subtotal', () => {
    expect(
      insertSale(
        ', discount_type, discount_value',
        "10000, 11000, 0, 0, -1000, 'IDR', 'cash', 0, 0, 1, 1, 'amount', 11000",
      ),
    ).toThrow(/sales_discount_amount_check/);
  });

  it('refuses a percentage discount above 100', () => {
    expect(
      insertSale(
        ', discount_type, discount_value',
        "10000, 10000, 0, 0, 0, 'IDR', 'cash', 0, 0, 1, 1, 'percent', 101",
      ),
    ).toThrow(/sales_discount_check/);
  });

  it('refuses a business date that is not YYYY-MM-DD', () => {
    expect(
      run(
        `INSERT INTO sales (id, sale_number, branch_id, business_date, completed_at, completed_by_id,
           status, subtotal_amount, discount_amount, promo_discount_amount, tax_amount, total_amount,
           currency, payment_method, amount_received, change_amount, created_at, updated_at)
         VALUES ('sale-test', 'DAG-261126-9999', '${DAGO}', '26-11-2026', 1, '${STAFF_DAGO}',
           'completed', 10000, 0, 0, 0, 10000, 'IDR', 'cash', 10000, 0, 1, 1)`,
      ),
    ).toThrow(/sales_business_date_check/);
  });

  it('refuses a sale without a branch', () => {
    expect(
      run(
        `INSERT INTO sales (id, sale_number, business_date, completed_at, completed_by_id,
           status, subtotal_amount, discount_amount, promo_discount_amount, tax_amount, total_amount,
           currency, payment_method, amount_received, change_amount, created_at, updated_at)
         VALUES ('sale-test', 'DAG-261126-9999', '${TODAY}', 1, '${STAFF_DAGO}',
           'completed', 10000, 0, 0, 0, 10000, 'IDR', 'cash', 10000, 0, 1, 1)`,
      ),
    ).toThrow(/NOT NULL/);
  });

  it('refuses a void status without the three void columns', () => {
    expect(
      run(
        `INSERT INTO sales (id, sale_number, branch_id, business_date, completed_at, completed_by_id,
           status, subtotal_amount, discount_amount, promo_discount_amount, tax_amount, total_amount,
           currency, payment_method, amount_received, change_amount, created_at, updated_at)
         VALUES ('sale-test', 'DAG-261126-9999', '${DAGO}', '${TODAY}', 1, '${STAFF_DAGO}',
           'void', 10000, 0, 0, 0, 10000, 'IDR', 'cash', 10000, 0, 1, 1)`,
      ),
    ).toThrow(/sales_void_check/);
  });
});

describe('sale lines snapshot the cost of the moment (FR-18, FR-42, FR-58)', () => {
  it('requires an HPP snapshot on every line', () => {
    expect(
      run(
        "INSERT INTO sale_items (sale_id, line_number, product_id, product_name, product_sku, category_name, unit_price_amount, quantity, line_total_amount, created_at) VALUES ('sale-1', 2, ?, 'Kopi Hitam (Demo)', 'KOP-001', 'Kopi', 18000, 1, 18000, 1)",
        UNTRACKED,
      ),
    ).toThrow(/NOT NULL/);
  });

  it('keeps the stored snapshot when the product cost changes', () => {
    getSqlite().prepare('UPDATE products SET hpp_amount = 9000 WHERE id = ?').run(TRACKED);
    expect(value<number>("SELECT hpp_amount FROM sale_items WHERE sale_id = 'sale-1'")).toBe(6000);
    getSqlite().prepare('UPDATE products SET hpp_amount = 6000 WHERE id = ?').run(TRACKED);
  });

  it('refuses a line total that is not unit price times quantity', () => {
    expect(
      run(
        "INSERT INTO sale_items (sale_id, line_number, product_id, product_name, product_sku, category_name, unit_price_amount, hpp_amount, quantity, line_total_amount, created_at) VALUES ('sale-1', 2, ?, 'Kopi Hitam (Demo)', 'KOP-001', 'Kopi', 18000, 7000, 2, 18000, 1)",
        UNTRACKED,
      ),
    ).toThrow(/sale_items_line_total_check/);
  });

  it('refuses a quantity of zero', () => {
    expect(
      run(
        "INSERT INTO sale_items (sale_id, line_number, product_id, product_name, product_sku, category_name, unit_price_amount, hpp_amount, quantity, line_total_amount, created_at) VALUES ('sale-1', 2, ?, 'Kopi Hitam (Demo)', 'KOP-001', 'Kopi', 18000, 7000, 0, 0, 1)",
        UNTRACKED,
      ),
    ).toThrow(/sale_items_quantity_check/);
  });

  it('refuses two lines of the same product on one sale', () => {
    expect(
      run(
        "INSERT INTO sale_items (sale_id, line_number, product_id, product_name, product_sku, category_name, unit_price_amount, hpp_amount, quantity, line_total_amount, created_at) VALUES ('sale-1', 2, ?, 'Kopi Susu Botol (Demo)', 'KMS-002', 'Kopi', 15000, 6000, 1, 15000, 1)",
        TRACKED,
      ),
    ).toThrow(/UNIQUE/);
  });
});

describe('the stock ledgers', () => {
  it('refuses a movement of zero', () => {
    expect(
      run(
        "INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, user_id, created_at) VALUES (?, ?, 'stock_in', 0, ?, 1)",
        DAGO,
        TRACKED,
        OWNER,
      ),
    ).toThrow(/product_stock_movements_quantity_delta_check/);
  });

  it('refuses an adjustment without a reason', () => {
    expect(
      run(
        "INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, user_id, created_at) VALUES (?, ?, 'adjustment', 1, ?, 1)",
        DAGO,
        TRACKED,
        OWNER,
      ),
    ).toThrow(/product_stock_movements_reason_check/);
  });

  it('refuses a reason on a stock-in', () => {
    expect(
      run(
        "INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, reason, user_id, created_at) VALUES (?, ?, 'stock_in', 1, 'damaged', ?, 1)",
        DAGO,
        TRACKED,
        OWNER,
      ),
    ).toThrow(/product_stock_movements_reason_check/);
  });

  it('refuses a sale movement without a sale', () => {
    expect(
      run(
        "INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, user_id, created_at) VALUES (?, ?, 'sale', -1, ?, 1)",
        DAGO,
        TRACKED,
        OWNER,
      ),
    ).toThrow(/product_stock_movements_sale_reference_check/);
  });

  it('refuses a positive sale movement', () => {
    expect(
      run(
        "INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, sale_id, user_id, created_at) VALUES (?, ?, 'sale', 1, 'sale-1', ?, 1)",
        RIAU,
        TRACKED,
        OWNER,
      ),
    ).toThrow(/product_stock_movements_direction_check/);
  });

  it('refuses a count reference on a movement that is not a stock-count adjustment', () => {
    expect(
      run(
        "INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, reason, stock_count_id, user_id, created_at) VALUES (?, ?, 'adjustment', 1, 'damaged', 'count-1', ?, 1)",
        RIAU,
        TRACKED,
        OWNER,
      ),
    ).toThrow(/product_stock_movements_stock_count_reference_check/);
  });

  it('refuses a central supply row that names a branch', () => {
    expect(
      run(
        "INSERT INTO supply_stock (stock_location, supply_item_id, branch_id, quantity_on_hand, updated_at) VALUES ('central', ?, ?, 1, 0)",
        MILK,
        DAGO,
      ),
    ).toThrow(/supply_stock_location_check|UNIQUE/);
  });

  it('refuses a branch supply row whose branch does not mirror its location', () => {
    expect(
      run(
        'INSERT INTO supply_stock (stock_location, supply_item_id, branch_id, quantity_on_hand, updated_at) VALUES (?, ?, ?, 1, 0)',
        RIAU,
        MILK,
        DAGO,
      ),
    ).toThrow(/supply_stock_location_check/);
  });

  it('refuses a branch supply row with no branch at all', () => {
    expect(
      run(
        'INSERT INTO supply_stock (stock_location, supply_item_id, branch_id, quantity_on_hand, updated_at) VALUES (?, ?, NULL, 1, 0)',
        RIAU,
        MILK,
      ),
    ).toThrow(/supply_stock_location_check/);
  });

  it('refuses a distribution movement without a distribution', () => {
    expect(
      run(
        "INSERT INTO supply_stock_movements (stock_location, branch_id, supply_item_id, type, quantity_delta, user_id, created_at) VALUES ('central', NULL, ?, 'distribution_out', -1, ?, 1)",
        MILK,
        OWNER,
      ),
    ).toThrow(/supply_stock_movements_distribution_reference_check/);
  });

  it('refuses a positive distribution_out', () => {
    expect(
      run(
        "INSERT INTO supply_stock_movements (stock_location, branch_id, supply_item_id, type, quantity_delta, distribution_id, user_id, created_at) VALUES ('central', NULL, ?, 'distribution_out', 1, 'dist-1', ?, 1)",
        MILK,
        OWNER,
      ),
    ).toThrow(/supply_stock_movements_direction_check/);
  });

  it('refuses two lines of the same item in one distribution', () => {
    expect(
      run(
        "INSERT INTO distribution_lines (distribution_id, supply_item_id, quantity, created_at) VALUES ('dist-1', ?, 5, 1)",
        MILK,
      ),
    ).toThrow(/UNIQUE/);
  });

  it('refuses a distribution line of zero', () => {
    getSqlite()
      .prepare(
        "INSERT INTO distributions (id, direction, branch_id, created_by_id, created_at) VALUES ('dist-2', 'to_central', ?, ?, 600)",
      )
      .run(DAGO, OWNER);
    expect(
      run(
        "INSERT INTO distribution_lines (distribution_id, supply_item_id, quantity, created_at) VALUES ('dist-2', ?, 0, 1)",
        MILK,
      ),
    ).toThrow(/distribution_lines_quantity_check/);
  });
});

describe('the daily count', () => {
  it('refuses a variance that is not counted minus recorded', () => {
    expect(
      run(
        "INSERT INTO stock_count_lines (stock_count_id, product_id, counted_quantity, recorded_quantity, variance, decision, created_at, updated_at) VALUES ('count-3', ?, 4, 3, 2, 'pending', 1, 1)",
        TRACKED,
      ),
    ).toThrow(/stock_count_lines_variance_check/);
  });

  it('refuses a confirmed variance with no adjustment movement', () => {
    expect(
      run(
        "INSERT INTO stock_count_lines (stock_count_id, product_id, counted_quantity, recorded_quantity, variance, decision, movement_id, created_at, updated_at) VALUES ('count-3', ?, 4, 3, 1, 'confirmed', NULL, 1, 1)",
        TRACKED,
      ),
    ).toThrow(/stock_count_lines_movement_check/);
  });

  it('refuses a rejected variance that still carries a movement', () => {
    const movementId = value<number>('SELECT id FROM product_stock_movements ORDER BY id LIMIT 1');
    expect(
      run(
        "INSERT INTO stock_count_lines (stock_count_id, product_id, counted_quantity, recorded_quantity, variance, decision, movement_id, created_at, updated_at) VALUES ('count-3', ?, 4, 3, 1, 'rejected', ?, 1, 1)",
        TRACKED,
        movementId,
      ),
    ).toThrow(/stock_count_lines_movement_check/);
  });

  it('accepts a line counted exactly as recorded, confirmed without a movement', () => {
    expect(
      run(
        "INSERT INTO stock_count_lines (stock_count_id, product_id, counted_quantity, recorded_quantity, variance, decision, movement_id, created_at, updated_at) VALUES ('count-3', ?, 3, 3, 0, 'confirmed', NULL, 1, 1)",
        TRACKED,
      ),
    ).not.toThrow();
  });

  it('refuses a settled count without who settled it', () => {
    expect(
      run(
        "INSERT INTO stock_counts (id, branch_id, business_date, status, submitted_by_id, submitted_at, created_at, updated_at) VALUES ('count-4', ?, '2026-11-20', 'settled', ?, 1, 1, 1)",
        RIAU,
        STAFF_RIAU,
      ),
    ).toThrow(/stock_counts_settled_check/);
  });
});

describe('cash: expenses, petty cash and deposits', () => {
  it('refuses an expense of zero', () => {
    expect(
      run(
        "INSERT INTO expenses (id, branch_id, business_date, category, amount, source, note, status, recorded_by_id, recorded_at, created_at, updated_at) VALUES ('exp-2', ?, ?, 'other', 0, 'till', '', 'recorded', ?, 1, 1, 1)",
        DAGO,
        TODAY,
        STAFF_DAGO,
      ),
    ).toThrow(/expenses_amount_check/);
  });

  it('refuses an unknown expense category', () => {
    expect(
      run(
        "INSERT INTO expenses (id, branch_id, business_date, category, amount, source, note, status, recorded_by_id, recorded_at, created_at, updated_at) VALUES ('exp-2', ?, ?, 'entertainment', 1000, 'till', '', 'recorded', ?, 1, 1, 1)",
        DAGO,
        TODAY,
        STAFF_DAGO,
      ),
    ).toThrow(/expenses_category_check/);
  });

  it('refuses a void expense without who voided it and why', () => {
    expect(
      run(
        "INSERT INTO expenses (id, branch_id, business_date, category, amount, source, note, status, recorded_by_id, recorded_at, created_at, updated_at) VALUES ('exp-2', ?, ?, 'other', 1000, 'till', '', 'void', ?, 1, 1, 1)",
        DAGO,
        TODAY,
        STAFF_DAGO,
      ),
    ).toThrow(/expenses_void_check/);
  });

  it('refuses a negative top-up', () => {
    expect(
      run(
        "INSERT INTO petty_cash_entries (branch_id, kind, amount_delta, note, user_id, idempotency_key, created_at) VALUES (?, 'top_up', -1000, '', ?, 'topup-dago-0002', 1)",
        DAGO,
        OWNER,
      ),
    ).toThrow(/petty_cash_entries_amount_delta_check/);
  });

  it('refuses an expense entry that names no expense', () => {
    expect(
      run(
        "INSERT INTO petty_cash_entries (branch_id, kind, amount_delta, note, user_id, created_at) VALUES (?, 'expense', -1000, '', ?, 1)",
        DAGO,
        STAFF_DAGO,
      ),
    ).toThrow(/petty_cash_entries_expense_check/);
  });

  it('refuses a top-up without an idempotency key', () => {
    expect(
      run(
        "INSERT INTO petty_cash_entries (branch_id, kind, amount_delta, note, user_id, created_at) VALUES (?, 'top_up', 1000, '', ?, 1)",
        DAGO,
        OWNER,
      ),
    ).toThrow(/petty_cash_entries_idempotency_key_check/);
  });

  it('refuses two entries of the same kind for one expense', () => {
    getSqlite()
      .prepare(
        "INSERT INTO petty_cash_entries (branch_id, kind, amount_delta, expense_id, note, user_id, created_at) VALUES (?, 'expense', -1000, 'exp-1', '', ?, 1)",
      )
      .run(DAGO, STAFF_DAGO);
    expect(
      run(
        "INSERT INTO petty_cash_entries (branch_id, kind, amount_delta, expense_id, note, user_id, created_at) VALUES (?, 'expense', -1000, 'exp-1', '', ?, 1)",
        DAGO,
        STAFF_DAGO,
      ),
    ).toThrow(/UNIQUE/);
    withinResetBypass(() => {
      getSqlite().prepare("DELETE FROM petty_cash_entries WHERE expense_id = 'exp-1'").run();
    });
  });

  it('refuses a deposit variance that is not amount minus expected cash', () => {
    expect(
      run(
        "INSERT INTO deposits (id, branch_id, business_date, amount, note, status, expected_cash_amount, variance_amount, submitted_by_id, submitted_at, created_at, updated_at) VALUES ('dep-4', ?, '2026-11-20', 90000, '', 'submitted', 100000, 0, ?, 1, 1, 1)",
        DAGO,
        STAFF_DAGO,
      ),
    ).toThrow(/deposits_variance_check/);
  });

  it('accepts a negative expected cash and a negative variance', () => {
    expect(
      run(
        "INSERT INTO deposits (id, branch_id, business_date, amount, note, status, expected_cash_amount, variance_amount, submitted_by_id, submitted_at, created_at, updated_at) VALUES ('dep-5', ?, '2026-11-19', 0, '', 'submitted', -5000, 5000, ?, 1, 1, 1)",
        DAGO,
        STAFF_DAGO,
      ),
    ).not.toThrow();
  });

  it('refuses a rejected deposit without a reject reason', () => {
    expect(
      run(
        "INSERT INTO deposits (id, branch_id, business_date, amount, note, status, expected_cash_amount, variance_amount, submitted_by_id, submitted_at, decided_by_id, decided_at, created_at, updated_at) VALUES ('dep-6', ?, '2026-11-18', 100000, '', 'rejected', 100000, 0, ?, 1, ?, 2, 1, 2)",
        DAGO,
        STAFF_DAGO,
        OWNER,
      ),
    ).toThrow(/deposits_decision_check/);
  });

  it('refuses a confirmed deposit without who decided it', () => {
    expect(
      run(
        "INSERT INTO deposits (id, branch_id, business_date, amount, note, status, expected_cash_amount, variance_amount, submitted_by_id, submitted_at, created_at, updated_at) VALUES ('dep-7', ?, '2026-11-17', 100000, '', 'confirmed', 100000, 0, ?, 1, 1, 1)",
        DAGO,
        STAFF_DAGO,
      ),
    ).toThrow(/deposits_decision_check/);
  });

  it('refuses an unknown reject reason', () => {
    expect(
      run(
        "INSERT INTO deposits (id, branch_id, business_date, amount, note, status, expected_cash_amount, variance_amount, reject_reason, submitted_by_id, submitted_at, decided_by_id, decided_at, created_at, updated_at) VALUES ('dep-8', ?, '2026-11-16', 100000, '', 'rejected', 100000, 0, 'because', ?, 1, ?, 2, 1, 2)",
        DAGO,
        STAFF_DAGO,
        OWNER,
      ),
    ).toThrow(/deposits_decision_check/);
  });
});

describe('catalogue, branches and accounts', () => {
  it('refuses a lowercase SKU', () => {
    expect(run("UPDATE products SET sku = 'kms-002' WHERE id = ?", TRACKED)).toThrow(
      /products_sku_check/,
    );
  });

  it('refuses a fractional price', () => {
    expect(run('UPDATE products SET price_amount = 15000.5 WHERE id = ?', TRACKED)).toThrow(
      /products_price_check/,
    );
  });

  it('refuses a low-stock threshold on an untracked product', () => {
    expect(run('UPDATE products SET low_stock_threshold = 3 WHERE id = ?', UNTRACKED)).toThrow(
      /products_low_stock_threshold_check/,
    );
  });

  it('refuses a tracked product without a low-stock threshold', () => {
    expect(run('UPDATE products SET low_stock_threshold = NULL WHERE id = ?', TRACKED)).toThrow(
      /products_low_stock_threshold_check/,
    );
  });

  it('refuses an unknown HPP source', () => {
    expect(run("UPDATE products SET hpp_source = 'guess' WHERE id = ?", TRACKED)).toThrow(
      /products_hpp_source_check/,
    );
  });

  it('refuses a lowercase branch code', () => {
    expect(run("UPDATE branches SET code = 'dag' WHERE id = ?", DAGO)).toThrow(
      /branches_code_check/,
    );
  });

  it('refuses punctuation in a branch code', () => {
    expect(run("UPDATE branches SET code = 'DA-G' WHERE id = ?", DAGO)).toThrow(
      /branches_code_check/,
    );
  });

  it('refuses a branch tax rate above 25 per cent', () => {
    expect(run('UPDATE branches SET tax_rate_percent = 26 WHERE id = ?', DAGO)).toThrow(
      /branches_tax_rate_check/,
    );
  });

  it('refuses an owner bound to a branch', () => {
    expect(run('UPDATE users SET branch_id = ? WHERE id = ?', DAGO, OWNER)).toThrow(
      /users_branch_check/,
    );
  });

  it('refuses a staff account without a branch', () => {
    expect(run('UPDATE users SET branch_id = NULL WHERE id = ?', STAFF_DAGO)).toThrow(
      /users_branch_check/,
    );
  });

  it('refuses an unknown role', () => {
    expect(run("UPDATE users SET role = 'manager' WHERE id = ?", STAFF_RIAU)).toThrow(
      /users_role_check/,
    );
  });

  it('refuses a second settings row', () => {
    expect(
      run(
        "INSERT INTO shop_settings (id, business_name, city, timezone, currency, low_stock_default, created_at, updated_at) VALUES (2, 'Toko Lain (Demo)', 'Bandung', 'Asia/Jakarta', 'IDR', 5, 0, 0)",
      ),
    ).toThrow(/shop_settings_single_row_check/);
  });

  it('refuses a currency other than rupiah', () => {
    expect(run("UPDATE shop_settings SET currency = 'USD' WHERE id = 1")).toThrow(
      /shop_settings_currency_check/,
    );
  });

  it('refuses a category name that differs only in case', () => {
    expect(
      run(
        "INSERT INTO categories (id, name, sort_order, created_at, updated_at) VALUES ('cat-2', 'kopi', 2, 0, 0)",
      ),
    ).toThrow(/UNIQUE/);
  });

  it('refuses a recipe component of zero', () => {
    expect(
      run('UPDATE recipe_components SET quantity_per_unit = 0 WHERE product_id = ?', TRACKED),
    ).toThrow(/recipe_components_quantity_check/);
  });
});

describe('promotions', () => {
  it('refuses a promo that ends before it starts', () => {
    expect(run("UPDATE promos SET ends_on = '2026-10-01' WHERE id = 'promo-1'")).toThrow(
      /promos_period_check/,
    );
  });

  it('refuses a percentage above 100', () => {
    expect(run("UPDATE promos SET rule_value = 101 WHERE id = 'promo-1'")).toThrow(
      /promos_rule_value_check/,
    );
  });

  it('refuses a claim limit of zero', () => {
    expect(run("UPDATE promos SET max_claims = 0 WHERE id = 'promo-1'")).toThrow(
      /promos_max_claims_check/,
    );
  });

  it('refuses terms that are too short', () => {
    expect(run("UPDATE promos SET terms = 'singkat' WHERE id = 'promo-1'")).toThrow(
      /promos_terms_check/,
    );
  });
});

describe('the simulated integrations are simulated in the schema (ADR 0009)', () => {
  it('refuses storing a message as sent: the column admits one value', () => {
    expect(
      run(
        "INSERT INTO message_outbox (event, branch_id, recipient_role, recipient_label, locale, message_text, status, reference_kind, reference_id, created_at) VALUES ('daily_closing', ?, 'owner', 'Pemilik', 'id', 'Ringkasan harian (demo).', 'sent', 'branch', ?, 1)",
        DAGO,
        DAGO,
      ),
    ).toThrow(/message_outbox_status_check/);
  });

  it('refuses editing a stored message at all', () => {
    expect(run("UPDATE message_outbox SET status = 'sent' WHERE id = 1")).toThrow(
      /message_outbox is append-only/,
    );
  });

  it('refuses a stored message whose recipient label looks like a telephone number', () => {
    expect(
      run(
        "INSERT INTO message_outbox (event, branch_id, recipient_role, recipient_label, locale, message_text, status, reference_kind, reference_id, created_at) VALUES ('daily_closing', ?, 'owner', '081234567890', 'id', 'Ringkasan harian (demo).', 'not_sent', 'branch', ?, 1)",
        DAGO,
        DAGO,
      ),
    ).toThrow(/message_outbox_recipient_label_check/);
  });

  it('accepts a branch name with a digit as a recipient label', () => {
    expect(
      run(
        "INSERT INTO message_outbox (event, branch_id, recipient_role, recipient_label, locale, message_text, status, reference_kind, reference_id, created_at) VALUES ('daily_closing', ?, 'staff', 'Staf Cabang 2 (Demo)', 'id', 'Ringkasan harian (demo).', 'not_sent', 'branch', ?, 1)",
        DAGO,
        DAGO,
      ),
    ).not.toThrow();
  });

  it('refuses an unknown outbox event', () => {
    expect(
      run(
        "INSERT INTO message_outbox (event, branch_id, recipient_role, recipient_label, locale, message_text, status, reference_kind, reference_id, created_at) VALUES ('invoice_sent', ?, 'owner', 'Pemilik', 'id', 'Ringkasan harian (demo).', 'not_sent', 'branch', ?, 1)",
        DAGO,
        DAGO,
      ),
    ).toThrow(/message_outbox_event_check/);
  });

  it('refuses an attendance photo marker outside the two simulated values', () => {
    expect(
      run(
        "INSERT INTO attendance_records (id, branch_id, staff_user_id, business_date, kind, recorded_at, photo_marker, created_at) VALUES ('att-3', ?, ?, '2026-11-20', 'clock_in', 1, 'foto_asli', 1)",
        DAGO,
        STAFF_DAGO,
      ),
    ).toThrow(/attendance_records_photo_marker_check/);
  });
});

/**
 * **Invariant A** (FR-52, FR-53). Each case writes exactly one bad row with raw SQL, asserts
 * that the query names it, deletes it inside the reset bypass, and asserts the query is empty
 * again — so the clause is shown to catch that one thing and nothing else.
 */
describe('invariant A: the attendance and note rules the schema cannot state', () => {
  it('holds for the fixture', () => {
    expect(findPeopleMismatches(getDb())).toEqual([]);
  });

  it('reports a clock-out with no clock-in for that shift', () => {
    getSqlite()
      .prepare(
        `INSERT INTO attendance_records (id, branch_id, staff_user_id, business_date, kind,
           recorded_at, photo_marker, created_at)
         VALUES ('att-orphan', ?, ?, ?, 'clock_out', ?, 'tanpa_foto', ?)`,
      )
      .run(RIAU, STAFF_RIAU, TODAY, CLOCK_OUT_AT, CLOCK_OUT_AT);

    expect(findPeopleMismatches(getDb())).toEqual([
      {
        problem: 'clock_out_without_clock_in',
        location: RIAU,
        itemId: 'att-orphan',
        balance: null,
        ledger: 0,
      },
    ]);

    withinResetBypass(() => {
      getSqlite().prepare("DELETE FROM attendance_records WHERE id = 'att-orphan'").run();
    });
    expect(findPeopleMismatches(getDb())).toEqual([]);
  });

  it('accepts a clock-out once the shift has its clock-in', () => {
    const sqlite = getSqlite();
    sqlite
      .prepare(
        `INSERT INTO attendance_records (id, branch_id, staff_user_id, business_date, kind,
           recorded_at, photo_marker, created_at)
         VALUES ('att-riau-in', ?, ?, ?, 'clock_in', ?, 'foto_simulasi', ?),
                ('att-riau-out', ?, ?, ?, 'clock_out', ?, 'foto_simulasi', ?)`,
      )
      .run(
        RIAU,
        STAFF_RIAU,
        TODAY,
        CLOCK_IN_AT,
        CLOCK_IN_AT,
        RIAU,
        STAFF_RIAU,
        TODAY,
        CLOCK_OUT_AT,
        CLOCK_OUT_AT,
      );

    expect(findPeopleMismatches(getDb())).toEqual([]);

    withinResetBypass(() => {
      sqlite.prepare("DELETE FROM attendance_records WHERE id LIKE 'att-riau-%'").run();
    });
  });

  it('reports a note marked read by an account that is not the owner', () => {
    const sqlite = getSqlite();
    sqlite
      .prepare('UPDATE staff_notes SET read_by_id = ?, read_at = ? WHERE id = ?')
      .run(STAFF_DAGO, CLOCK_OUT_AT, 'note-1');

    expect(findPeopleMismatches(getDb())).toEqual([
      {
        problem: 'note_read_by_non_owner',
        location: DAGO,
        itemId: 'note-1',
        balance: null,
        ledger: 0,
      },
    ]);

    sqlite
      .prepare('UPDATE staff_notes SET read_by_id = NULL, read_at = NULL WHERE id = ?')
      .run('note-1');
    expect(findPeopleMismatches(getDb())).toEqual([]);
  });

  it('reports an attendance instant that falls outside its own business date in WIB', () => {
    // One millisecond before 00.00 WIB on TODAY, which belongs to the day before.
    getSqlite()
      .prepare(
        `INSERT INTO attendance_records (id, branch_id, staff_user_id, business_date, kind,
           recorded_at, photo_marker, created_at)
         VALUES ('att-wrong-date', ?, ?, ?, 'clock_in', ?, 'foto_simulasi', ?)`,
      )
      .run(RIAU, STAFF_RIAU, TODAY, 1795625999999, 1795625999999);

    expect(findPeopleMismatches(getDb()).map((row) => row.problem)).toEqual([
      'attendance_instant_outside_business_date',
    ]);

    withinResetBypass(() => {
      getSqlite().prepare("DELETE FROM attendance_records WHERE id = 'att-wrong-date'").run();
    });
    expect(findPeopleMismatches(getDb())).toEqual([]);
  });

  it('refuses a second clock-in for the same account and shift (unique index)', () => {
    expect(
      run(
        `INSERT INTO attendance_records (id, branch_id, staff_user_id, business_date, kind,
           recorded_at, photo_marker, created_at)
         VALUES ('att-twice', ?, ?, ?, 'clock_in', ?, 'foto_simulasi', ?)`,
        DAGO,
        STAFF_DAGO,
        TODAY,
        CLOCK_IN_AT,
        CLOCK_IN_AT,
      ),
    ).toThrow(/UNIQUE/i);
  });

  it('refuses editing an attendance record at all (append-only trigger, FR-53)', () => {
    expect(
      run("UPDATE attendance_records SET photo_marker = 'tanpa_foto' WHERE id = 'att-1'"),
    ).toThrow();
  });

  it('refuses a note body shorter than ten characters (FR-52)', () => {
    expect(
      run(
        `INSERT INTO staff_notes (id, branch_id, author_user_id, body, read_by_id, read_at,
           created_at, updated_at)
         VALUES ('note-short', ?, ?, 'Terlalu', NULL, NULL, 1, 1)`,
        DAGO,
        STAFF_DAGO,
      ),
    ).toThrow();
  });

  it('refuses a read note with no reader, and a reader with no instant (FR-52)', () => {
    expect(run("UPDATE staff_notes SET read_at = ? WHERE id = 'note-1'", CLOCK_OUT_AT)).toThrow();
    expect(run("UPDATE staff_notes SET read_by_id = ? WHERE id = 'note-1'", OWNER)).toThrow();
  });
});

describe('the per-area caps (FR-34)', () => {
  it('refuses a used count above its cap', () => {
    expect(run("UPDATE visitor_counters SET used_count = 2001 WHERE area = 'sales'")).toThrow(
      /visitor_counters_used_count_check/,
    );
  });

  it('refuses a used count below zero', () => {
    expect(run("UPDATE visitor_counters SET used_count = -1 WHERE area = 'sales'")).toThrow(
      /visitor_counters_used_count_check/,
    );
  });

  it('refuses an unknown area', () => {
    expect(
      run(
        "INSERT INTO visitor_counters (area, used_count, cap_count, updated_at) VALUES ('invoices', 0, 10, 0)",
      ),
    ).toThrow(/visitor_counters_area_check/);
  });

  it('refuses a change to a cap', () => {
    expect(run("UPDATE visitor_counters SET cap_count = 99999 WHERE area = 'sales'")).toThrow(
      /cap are fixed by the migration/,
    );
  });

  it('refuses deleting a counter even while the reset holds the flag', () => {
    withinResetBypass(() => {
      expect(run("DELETE FROM visitor_counters WHERE area = 'sales'")).toThrow(
        /visitor_counters rows are permanent/,
      );
    });
  });

  it('accepts the reset setting a used count back to zero', () => {
    getSqlite().prepare("UPDATE visitor_counters SET used_count = 5 WHERE area = 'sales'").run();
    expect(
      run("UPDATE visitor_counters SET used_count = 0, updated_at = 1 WHERE area = 'sales'"),
    ).not.toThrow();
  });
});

describe('triggers: a completed sale and the ledgers cannot be edited', () => {
  it('refuses changing the total of a sale', () => {
    expect(run('UPDATE sales SET total_amount = 1 WHERE id = ?', 'sale-1')).toThrow(
      /only change from completed to void/,
    );
  });

  it('refuses moving a sale to another branch (FR-39)', () => {
    expect(run('UPDATE sales SET branch_id = ? WHERE id = ?', RIAU, 'sale-1')).toThrow(
      /only change from completed to void|branch_id is immutable/,
    );
  });

  it('accepts the void transition and then refuses restoring it', () => {
    getSqlite()
      .prepare(
        "UPDATE sales SET status = 'void', voided_at = 9000, voided_by_id = ?, void_reason = 'wrong_item', updated_at = 9000 WHERE id = 'sale-2'",
      )
      .run(OWNER);
    expect(value<string>("SELECT status FROM sales WHERE id = 'sale-2'")).toBe('void');

    expect(
      run(
        "UPDATE sales SET status = 'completed', voided_at = NULL, voided_by_id = NULL, void_reason = NULL WHERE id = 'sale-2'",
      ),
    ).toThrow(/only change from completed to void/);
  });

  it('refuses changing whether a product tracks stock', () => {
    expect(
      run('UPDATE products SET track_stock = 1, low_stock_threshold = 1 WHERE id = ?', UNTRACKED),
    ).toThrow(/track_stock is immutable/);
  });

  it.each([
    ['sale_items', "UPDATE sale_items SET quantity = 5 WHERE sale_id = 'sale-1'"],
    [
      'product_stock_movements',
      "UPDATE product_stock_movements SET quantity_delta = -9 WHERE sale_id = 'sale-1'",
    ],
    [
      'supply_stock_movements',
      "UPDATE supply_stock_movements SET quantity_delta = -9 WHERE distribution_id = 'dist-1'",
    ],
    ['distributions', "UPDATE distributions SET direction = 'to_central' WHERE id = 'dist-1'"],
    ['distribution_lines', 'UPDATE distribution_lines SET quantity = 7 WHERE id = 1'],
    ['promo_claims', 'UPDATE promo_claims SET discount_amount = 1 WHERE id = 1'],
    ['petty_cash_entries', 'UPDATE petty_cash_entries SET amount_delta = 1 WHERE id = 1'],
    ['activity_log', "UPDATE activity_log SET action = 'edited' WHERE id = 1"],
    ['message_outbox', "UPDATE message_outbox SET message_text = 'diubah' WHERE id = 1"],
    ['attendance_records', "UPDATE attendance_records SET kind = 'clock_out' WHERE id = 'att-1'"],
  ])('refuses an update of the append-only table %s', (table, statement) => {
    expect(run(statement)).toThrow(new RegExp(`${table} is append-only`));
  });

  it.each([
    ['expenses', `UPDATE expenses SET branch_id = '${RIAU}' WHERE id = 'exp-1'`],
    ['deposits', `UPDATE deposits SET branch_id = '${RIAU}' WHERE id = 'dep-1'`],
    ['stock_counts', `UPDATE stock_counts SET branch_id = '${DAGO}' WHERE id = 'count-1'`],
    ['staff_notes', `UPDATE staff_notes SET branch_id = '${RIAU}' WHERE id = 'note-1'`],
  ])('refuses moving a %s row to another branch (FR-39)', (table, statement) => {
    expect(run(statement)).toThrow(new RegExp(`${table}.branch_id is immutable`));
  });

  it('still allows moving a staff member between branches (FR-40)', () => {
    expect(run('UPDATE users SET branch_id = ? WHERE id = ?', DAGO, STAFF_RIAU)).not.toThrow();
    getSqlite().prepare('UPDATE users SET branch_id = ? WHERE id = ?').run(RIAU, STAFF_RIAU);
  });
});

describe('triggers: protected seed rows', () => {
  it('refuses deactivating a protected branch', () => {
    expect(run('UPDATE branches SET is_active = 0 WHERE id = ?', DAGO)).toThrow(
      /protected branches row cannot be activated or deactivated/,
    );
  });

  it('refuses deactivating a protected account', () => {
    expect(run('UPDATE users SET is_active = 0 WHERE id = ?', STAFF_DAGO)).toThrow(
      /protected users row cannot be activated or deactivated/,
    );
  });

  it('refuses clearing the protected flag', () => {
    expect(run('UPDATE branches SET is_protected = 0 WHERE id = ?', DAGO)).toThrow(
      /branches.is_protected is immutable/,
    );
  });

  it('refuses deleting a protected branch', () => {
    expect(run('DELETE FROM branches WHERE id = ?', DAGO)).toThrow(
      /protected branch cannot be deleted/,
    );
  });

  it('still allows renaming a protected branch', () => {
    expect(
      run("UPDATE branches SET name = 'Cabang Dago Baru (Demo)' WHERE id = ?", DAGO),
    ).not.toThrow();
    getSqlite().prepare("UPDATE branches SET name = 'Cabang Dago (Demo)' WHERE id = ?").run(DAGO);
  });

  it('still allows deactivating an unprotected branch', () => {
    expect(run('UPDATE branches SET is_active = 0 WHERE id = ?', RIAU)).not.toThrow();
    getSqlite().prepare('UPDATE branches SET is_active = 1 WHERE id = ?').run(RIAU);
  });
});

describe('triggers: nothing is deleted outside the reset', () => {
  it.each([
    ['sales', "DELETE FROM sales WHERE id = 'sale-1'"],
    ['sale_items', "DELETE FROM sale_items WHERE sale_id = 'sale-1'"],
    ['product_stock_movements', "DELETE FROM product_stock_movements WHERE sale_id = 'sale-1'"],
    [
      'supply_stock_movements',
      "DELETE FROM supply_stock_movements WHERE distribution_id = 'dist-1'",
    ],
    ['products', `DELETE FROM products WHERE id = '${UNTRACKED}'`],
    ['users', `DELETE FROM users WHERE id = '${STAFF_RIAU}'`],
    ['expenses', "DELETE FROM expenses WHERE id = 'exp-1'"],
    ['deposits', "DELETE FROM deposits WHERE id = 'dep-1'"],
    ['attendance_records', "DELETE FROM attendance_records WHERE id = 'att-1'"],
    ['staff_notes', "DELETE FROM staff_notes WHERE id = 'note-1'"],
    ['activity_log', 'DELETE FROM activity_log WHERE id = 1'],
    ['message_outbox', 'DELETE FROM message_outbox WHERE id = 1'],
    ['promos', "DELETE FROM promos WHERE id = 'promo-1'"],
    ['promo_claims', 'DELETE FROM promo_claims WHERE id = 1'],
    ['sale_sequences', `DELETE FROM sale_sequences WHERE branch_id = '${DAGO}'`],
    ['stock_counts', "DELETE FROM stock_counts WHERE id = 'count-1'"],
    ['stock_count_lines', 'DELETE FROM stock_count_lines WHERE id = 1'],
    ['shop_settings', 'DELETE FROM shop_settings WHERE id = 1'],
  ])('refuses deleting from %s', (table, statement) => {
    expect(run(statement)).toThrow(
      new RegExp(`${table} rows are deleted only by the hourly reset`),
    );
  });

  it('refuses deleting the demo state even while the reset holds the flag', () => {
    withinResetBypass(() => {
      expect(run('DELETE FROM demo_state WHERE id = 1')).toThrow(/one permanent row/);
    });
  });

  it('lets the reset delete a resettable row', () => {
    withinResetBypass(() => {
      expect(
        run("DELETE FROM message_outbox WHERE recipient_label = 'Staf Cabang 2 (Demo)'"),
      ).not.toThrow();
    });
  });

  it('refuses deleting a product that a sale line references, even during the reset', () => {
    withinResetBypass(() => {
      expect(run('DELETE FROM products WHERE id = ?', TRACKED)).toThrow(/FOREIGN KEY/);
    });
  });
});
