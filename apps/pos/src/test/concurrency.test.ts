import { once } from 'node:events';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findLedgerMismatches } from '@/db/integrity';
import { recordExpense, topUpPettyCash } from '@/features/cash/service';
import { createPromo } from '@/features/promos/service';
import {
  BRANCH_A,
  BRANCH_B,
  BRANCH_C,
  countRows,
  ownerActor,
  STAFF_C,
  ledgerBalanceOf,
  productBySku,
  saleRequest,
  setStock,
  setupTestDatabase,
  STAFF_A,
  STAFF_B,
  stockOf,
  TEST_NOW,
  TEST_TODAY,
  type TestDatabase,
} from './helpers';

/**
 * NFR-4 and ADR 0006: the guarantees come from SQLite's locking and constraints, so they must
 * hold across connections. Each worker thread is a separate staff member with its own
 * connection to the same database file, and all of them submit at the same moment.
 *
 * The three cases of architecture 6.5 that slice 1 can run: the last unit at one branch, five
 * units at one branch, the same sale id from every connection, and the fourth case restated
 * for branches — the same product at three branches at once. Slice 3 adds the third balance:
 * twenty expenses against one petty-cash balance that covers exactly one of them. Slice 5 adds
 * the promo maximum: twenty sales for the one claim a promo has left (FR-56).
 */
type Outcome =
  | { ok: true; saleId: string; saleNumber: string; replayed: boolean; promoId: string | null }
  | { ok: false; code: string };

const WORKER_FILE = path.join(import.meta.dirname, 'worker', 'sale-worker.mjs');
const EXPENSE_WORKER_FILE = path.join(import.meta.dirname, 'worker', 'expense-worker.mjs');
const WORKER_COUNT = 20;

let database: TestDatabase;

beforeAll(async () => {
  database = await setupTestDatabase({ historyDays: 1 });
});

afterAll(() => {
  database.cleanup();
});

type Submission = { branchId: string; input: unknown; staffUserId: string };

async function submitSimultaneously(submissions: Submission[]): Promise<Outcome[]> {
  const workers = submissions.map(
    (submission) =>
      new Worker(WORKER_FILE, {
        workerData: {
          databasePath: database.path,
          input: submission.input,
          branchId: submission.branchId,
          userId: submission.staffUserId,
          role: 'staff',
          nowMs: TEST_NOW.getTime(),
        },
        // Plain Node in the worker: none of the test runner's own flags.
        execArgv: [],
      }),
  );
  // Every worker has loaded the code and opened its connection before any is released.
  await Promise.all(workers.map((worker) => once(worker, 'message')));
  const outcomes = workers.map(
    (worker) =>
      new Promise<Outcome>((resolve, reject) => {
        worker.once('message', resolve);
        worker.once('error', reject);
      }),
  );
  workers.forEach((worker) => worker.postMessage('go'));
  return Promise.all(outcomes);
}

function sameSaleAtBranchA(sku: string, quantity = 1): Submission {
  return {
    branchId: BRANCH_A.id,
    staffUserId: STAFF_A.id,
    input: saleRequest(BRANCH_A.id, [{ sku, quantity }]),
  };
}

/**
 * **Invariant C under concurrency.** `applyPettyCashEntry` moves the balance with the same
 * conditional update as the two stock ledgers, so twenty staff spending the same petty cash at
 * the same moment must end with one expense, one ledger row and a balance of 0 — never a
 * negative balance and never a balance that disagrees with its ledger.
 */
type ExpenseOutcome = { ok: true; expenseId: string; amount: number } | { ok: false; code: string };

async function spendSimultaneously(
  branchId: string,
  staffUserId: string,
  amount: number,
): Promise<ExpenseOutcome[]> {
  const workers = Array.from(
    { length: WORKER_COUNT },
    () =>
      new Worker(EXPENSE_WORKER_FILE, {
        workerData: {
          databasePath: database.path,
          branchId,
          userId: staffUserId,
          role: 'staff',
          nowMs: TEST_NOW.getTime(),
          input: {
            id: crypto.randomUUID(),
            category: 'other',
            amount,
            source: 'petty_cash',
            note: 'Uji serentak',
          },
        },
        execArgv: [],
      }),
  );
  await Promise.all(workers.map((worker) => once(worker, 'message')));
  const outcomes = workers.map(
    (worker) =>
      new Promise<ExpenseOutcome>((resolve, reject) => {
        worker.once('message', resolve);
        worker.once('error', reject);
      }),
  );
  workers.forEach((worker) => worker.postMessage('go'));
  return Promise.all(outcomes);
}

/** The branch's petty-cash balance, and the sum of its ledger. */
function pettyCash(branchId: string): { balance: number; ledger: number } {
  const row = getSqlite()
    .prepare(
      `SELECT (SELECT balance_amount FROM petty_cash_accounts WHERE branch_id = ?) AS balance,
              COALESCE((SELECT SUM(amount_delta) FROM petty_cash_entries
                         WHERE branch_id = ?), 0) AS ledger`,
    )
    .get(branchId, branchId) as { balance: number; ledger: number };
  return row;
}

describe('simultaneous petty-cash expenses from 20 separate connections (FR-49, NFR-4)', () => {
  it('spends the last of the petty cash exactly once', async () => {
    // Brought to exactly one expense's worth through the real paths, so the ledger agrees.
    const amount = 120_000;
    const start = pettyCash(BRANCH_C.id).balance;
    const owner = ownerActor();
    if (start > amount) {
      recordExpense(
        {
          id: crypto.randomUUID(),
          category: 'other',
          amount: start - amount,
          source: 'petty_cash',
          note: 'Penyesuaian uji',
        },
        BRANCH_C.id,
        owner,
        { now: () => TEST_NOW },
      );
    } else if (start < amount) {
      topUpPettyCash(
        { id: crypto.randomUUID(), branchId: BRANCH_C.id, amount: amount - start, note: '' },
        owner,
        { now: () => TEST_NOW },
      );
    }
    expect(pettyCash(BRANCH_C.id).balance).toBe(amount);
    const entriesBefore = countRows('petty_cash_entries', 'branch_id = ?', BRANCH_C.id);

    const outcomes = await spendSimultaneously(BRANCH_C.id, STAFF_C.id, amount);

    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(1);
    expect(outcomes.filter((outcome) => !outcome.ok)).toEqual(
      Array(WORKER_COUNT - 1).fill({ ok: false, code: 'insufficient_stock' }),
    );
    const after = pettyCash(BRANCH_C.id);
    expect(after.balance).toBe(0);
    expect(after.balance).toBe(after.ledger);
    // One expense, one ledger row: the nineteen refusals wrote nothing at all.
    expect(countRows('petty_cash_entries', 'branch_id = ?', BRANCH_C.id)).toBe(entriesBefore + 1);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  }, 120_000);
});

describe('simultaneous sales from 20 separate connections (NFR-4)', () => {
  it('sells the last unit at one branch exactly once', async () => {
    const product = productBySku('RTI-002');
    setStock(BRANCH_A.id, product.id, 1);

    const outcomes = await submitSimultaneously(
      Array.from({ length: WORKER_COUNT }, () => sameSaleAtBranchA('RTI-002')),
    );

    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(1);
    expect(outcomes.filter((outcome) => !outcome.ok)).toEqual(
      Array(WORKER_COUNT - 1).fill({ ok: false, code: 'insufficient_stock' }),
    );
    expect(stockOf(BRANCH_A.id, product.id)).toBe(0);
    expect(stockOf(BRANCH_A.id, product.id)).toBe(ledgerBalanceOf(BRANCH_A.id, product.id));
    expect(
      countRows(
        'product_stock_movements',
        "branch_id = ? AND product_id = ? AND type = 'sale' AND created_at = ?",
        BRANCH_A.id,
        product.id,
        TEST_NOW.getTime(),
      ),
    ).toBe(1);
  }, 120_000);

  it('sells exactly 5 when 5 units remain', async () => {
    const product = productBySku('RTI-006');
    setStock(BRANCH_A.id, product.id, 5);
    const salesBefore = countRows('sales');

    const outcomes = await submitSimultaneously(
      Array.from({ length: WORKER_COUNT }, () => sameSaleAtBranchA('RTI-006')),
    );

    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(5);
    expect(stockOf(BRANCH_A.id, product.id)).toBe(0);
    expect(countRows('sales')).toBe(salesBefore + 5);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  }, 120_000);

  it('lets three branches each sell their own last unit of the same product', async () => {
    const product = productBySku('RTI-008');
    const branches = [
      { branch: BRANCH_A, staff: STAFF_A.id },
      { branch: BRANCH_B, staff: STAFF_B.id },
      // Branch C has no seeded staff of its own in this case, so its own staff member sells.
      { branch: BRANCH_C, staff: STAFF_A.id },
    ];
    for (const { branch } of branches) {
      setStock(branch.id, product.id, 1);
    }
    const staffOfC = (
      getSqlite()
        .prepare("SELECT id FROM users WHERE branch_id = ? AND role = 'staff'")
        .get(BRANCH_C.id) as { id: string }
    ).id;
    branches[2].staff = staffOfC;

    const outcomes = await submitSimultaneously(
      branches.flatMap(({ branch, staff }) =>
        Array.from({ length: 6 }, () => ({
          branchId: branch.id,
          staffUserId: staff,
          input: saleRequest(branch.id, [{ sku: 'RTI-008', quantity: 1 }]),
        })),
      ),
    );

    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(3);
    for (const { branch } of branches) {
      expect(stockOf(branch.id, product.id)).toBe(0);
      expect(ledgerBalanceOf(branch.id, product.id)).toBe(0);
    }
    expect(findLedgerMismatches(getDb())).toEqual([]);
  }, 120_000);

  it('gives every simultaneous sale at one branch its own transaction number', async () => {
    const outcomes = await submitSimultaneously(
      Array.from({ length: WORKER_COUNT }, () => sameSaleAtBranchA('KOP-001')),
    );
    const numbers = outcomes.map((outcome) => (outcome.ok ? outcome.saleNumber : 'failed'));

    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(WORKER_COUNT);
    expect(new Set(numbers).size).toBe(WORKER_COUNT);
    expect(numbers.every((number) => number.startsWith('DAG-'))).toBe(true);
  }, 120_000);

  it('stores one sale when the same sale id arrives from every connection (FR-17)', async () => {
    const product = productBySku('KMS-006');
    setStock(BRANCH_A.id, product.id, 40);
    const before = stockOf(BRANCH_A.id, product.id);
    const input = saleRequest(BRANCH_A.id, [{ sku: 'KMS-006', quantity: 2 }]);

    const outcomes = await submitSimultaneously(
      Array.from({ length: WORKER_COUNT }, () => ({
        branchId: BRANCH_A.id,
        staffUserId: STAFF_A.id,
        input,
      })),
    );

    expect(outcomes.filter((outcome) => outcome.ok && !outcome.replayed)).toHaveLength(1);
    expect(outcomes.filter((outcome) => outcome.ok && outcome.replayed)).toHaveLength(
      WORKER_COUNT - 1,
    );
    expect(countRows('sales', 'id = ?', input.id)).toBe(1);
    expect(countRows('product_stock_movements', 'sale_id = ?', input.id)).toBe(1);
    expect(stockOf(BRANCH_A.id, product.id)).toBe(before - 2);
  }, 120_000);
});

/**
 * **The promo maximum under concurrency (FR-56).** `applyPromoClaim` counts the claims and
 * inserts in one statement, so twenty tills taking the last claim of a promo at the same
 * moment must produce exactly one claim — never two, and never a promo one claim over its
 * maximum, which is what invariant M would report.
 */
function promoWithOneClaimLeft(branchId: string, maxClaims: number): string {
  const owner = ownerActor();
  const clock = { now: () => TEST_NOW };
  const id = crypto.randomUUID();
  createPromo(
    {
      id,
      name: `Promo Serentak ${id.slice(0, 8)} (demo)`,
      terms: 'Promo uji untuk pengujian serentak. Potongan Rp 1.000 per transaksi.',
      rule: { type: 'amount', value: 1_000 },
      startsOn: TEST_TODAY,
      endsOn: TEST_TODAY,
      branchIds: [branchId],
      maxClaims,
    } as never,
    owner,
    'id',
    clock,
    TEST_TODAY,
  );
  return id;
}

/** A sale at branch A claiming one promo, with the expected total the promo produces. */
function promoSaleAtBranchA(sku: string, promoId: string, discountAmount: number): Submission {
  const base = saleRequest(BRANCH_A.id, [{ sku, quantity: 1 }]);
  const totalAmount = base.expected.totalAmount - discountAmount;
  return {
    branchId: BRANCH_A.id,
    staffUserId: STAFF_A.id,
    input: {
      ...base,
      promo: { promoId },
      payment: { method: 'cash', amountReceived: totalAmount },
      expected: { ...base.expected, totalAmount },
    },
  };
}

describe('simultaneous promo claims from 20 separate connections (FR-56, NFR-4)', () => {
  it('records the last claim of a promo exactly once', async () => {
    // KOP-00x is an untracked product (FR-6), so no stock stands between the tills and the
    // one thing being contended here: the promo maximum.
    const promoId = promoWithOneClaimLeft(BRANCH_A.id, 1);

    const outcomes = await submitSimultaneously(
      Array.from({ length: WORKER_COUNT }, () => promoSaleAtBranchA('KOP-001', promoId, 1_000)),
    );

    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(1);
    expect(outcomes.filter((outcome) => !outcome.ok)).toEqual(
      Array(WORKER_COUNT - 1).fill({ ok: false, code: 'promo_refused' }),
    );
    expect(countRows('promo_claims', 'promo_id = ?', promoId)).toBe(1);
    // A refused claim rolls its whole sale back, so nineteen sales were never stored (FR-10).
    expect(countRows('sales', 'promo_id = ?', promoId)).toBe(1);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  }, 120_000);

  it('records exactly 5 claims when 5 of the maximum remain', async () => {
    // KOP-00x is an untracked product (FR-6), so no stock stands between the tills and the
    // one thing being contended here: the promo maximum.
    const promoId = promoWithOneClaimLeft(BRANCH_A.id, 5);

    const outcomes = await submitSimultaneously(
      Array.from({ length: WORKER_COUNT }, () => promoSaleAtBranchA('KOP-002', promoId, 1_000)),
    );

    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(5);
    expect(countRows('promo_claims', 'promo_id = ?', promoId)).toBe(5);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  }, 120_000);

  it('appends exactly one promo_limit_reached message, however many tills raced for it', async () => {
    // KOP-00x is an untracked product (FR-6), so no stock stands between the tills and the
    // one thing being contended here: the promo maximum.
    const promoId = promoWithOneClaimLeft(BRANCH_A.id, 2);

    await submitSimultaneously(
      Array.from({ length: WORKER_COUNT }, () => promoSaleAtBranchA('KOP-003', promoId, 1_000)),
    );

    expect(
      countRows('message_outbox', "event = 'promo_limit_reached' AND reference_id = ?", promoId),
    ).toBe(1);
    expect(countRows('message_outbox', "status <> 'not_sent'")).toBe(0);
  }, 120_000);
});
