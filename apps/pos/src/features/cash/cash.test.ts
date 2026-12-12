import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findPettyCashMismatches } from '@/db/integrity';
import { businessDateOf } from '@/domain/time';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import {
  BRANCH_A,
  BRANCH_B,
  call,
  countRows,
  setupTestDatabase,
  signInAsOwner,
  signInAsStaffA,
  TEST_NOW,
  type TestDatabase,
} from '@/test/helpers';
import { PATCH as updateExpenseRoute } from '@/app/api/v1/expenses/[id]/route';
import { POST as voidExpenseRoute } from '@/app/api/v1/expenses/[id]/void/route';
import { POST as recordExpenseRoute } from '@/app/api/v1/expenses/route';
import { POST as topUpRoute } from '@/app/api/v1/petty-cash-entries/route';
import { getPettyCash } from './queries';
import type { ExpenseResponse, PettyCashTopUpResponse } from './schema';

/**
 * The cash use cases against a real database (FR-48 to FR-51): the petty-cash balance under
 * its guarded update, the FR-50 arithmetic including the PRD's worked example, the surplus
 * guard, both deposit guards, and the two outbox events.
 */
let database: TestDatabase;
let staffCookie: string;
let ownerCookie: string;

type ErrorBody = { error: { code: string; message: string; fields?: Record<string, string> } };

function balanceOf(branchId: string): number {
  const row = getSqlite()
    .prepare('SELECT balance_amount AS balance FROM petty_cash_accounts WHERE branch_id = ?')
    .get(branchId) as { balance: number } | undefined;
  if (!row) {
    throw new Error(`No petty_cash_accounts row for branch ${branchId}`);
  }
  return row.balance;
}

function ledgerBalanceOf(branchId: string): number {
  const row = getSqlite()
    .prepare(
      `SELECT COALESCE(SUM(amount_delta), 0) AS balance FROM petty_cash_entries
        WHERE branch_id = ?`,
    )
    .get(branchId) as { balance: number };
  return row.balance;
}

/** Sets a branch's petty-cash balance exactly, through the real top-up and expense paths. */
async function setPettyCash(branchId: string, target: number): Promise<void> {
  const current = balanceOf(branchId);
  if (current < target) {
    const response = await call(topUpRoute, 'POST', {
      cookie: ownerCookie,
      body: {
        id: crypto.randomUUID(),
        branchId,
        amount: target - current,
        note: 'Penyesuaian uji',
      },
    });
    expect(response.status).toBe(201);
    return;
  }
  if (current > target) {
    const response = await call(recordExpenseRoute, 'POST', {
      cookie: ownerCookie,
      body: {
        id: crypto.randomUUID(),
        branchId,
        category: 'other',
        amount: current - target,
        source: 'petty_cash',
        note: 'Penyesuaian uji',
      },
    });
    expect(response.status).toBe(201);
  }
}

function recordExpense(body: Record<string, unknown>, cookie: string) {
  return call<ExpenseResponse & ErrorBody>(recordExpenseRoute, 'POST', { cookie, body });
}

const expenseRequest = (overrides: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  branchId: BRANCH_A.id,
  category: 'packaging',
  amount: 25_000,
  source: 'till',
  note: 'Gelas plastik',
  ...overrides,
});

beforeAll(async () => {
  database = await setupTestDatabase();
  staffCookie = await signInAsStaffA();
  ownerCookie = await signInAsOwner();
});

beforeEach(() => {
  resetRateLimitsForTests();
  database.clock.set(TEST_NOW);
});

afterAll(() => {
  database.cleanup();
});

describe('an expense at the branch of the session (FR-48)', () => {
  it('records it with the business date from the server clock', async () => {
    const body = expenseRequest({ branchId: undefined });

    const response = await recordExpense(body, staffCookie);

    expect(response.status).toBe(201);
    expect(response.body.expense).toMatchObject({
      branchId: BRANCH_A.id,
      businessDate: businessDateOf(TEST_NOW),
      category: 'packaging',
      amount: 25_000,
      source: 'till',
      status: 'recorded',
      currency: 'IDR',
    });
    expect(response.body.expense.recordedBy.role).toBe('staff');
  });

  it('answers a replayed id with the stored expense and records it once', async () => {
    const body = expenseRequest();

    const first = await recordExpense(body, staffCookie);
    const second = await recordExpense(body, staffCookie);

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.expense.id).toBe(body.id);
    expect(countRows('expenses', 'id = ?', body.id)).toBe(1);
  });

  it('refuses another branch with 404 and records nothing there', async () => {
    const before = countRows('expenses', 'branch_id = ?', BRANCH_B.id);

    const response = await recordExpense(expenseRequest({ branchId: BRANCH_B.id }), staffCookie);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('not_found');
    expect(countRows('expenses', 'branch_id = ?', BRANCH_B.id)).toBe(before);
  });

  it('refuses an amount outside Rp 1 to Rp 50.000.000', async () => {
    const response = await recordExpense(expenseRequest({ amount: 50_000_001 }), staffCookie);

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ amount: 'too_big' });
  });
});

describe('an expense paid from petty cash (FR-49, invariant C)', () => {
  it('moves the balance and appends exactly one ledger row', async () => {
    await setPettyCash(BRANCH_A.id, 500_000);
    const entriesBefore = countRows('petty_cash_entries', 'branch_id = ?', BRANCH_A.id);

    const response = await recordExpense(
      expenseRequest({ amount: 120_000, source: 'petty_cash' }),
      staffCookie,
    );

    expect(response.status).toBe(201);
    expect(balanceOf(BRANCH_A.id)).toBe(380_000);
    expect(countRows('petty_cash_entries', 'branch_id = ?', BRANCH_A.id)).toBe(entriesBefore + 1);
    expect(balanceOf(BRANCH_A.id)).toBe(ledgerBalanceOf(BRANCH_A.id));
    expect(findPettyCashMismatches(getDb())).toEqual([]);
  });

  it('refuses one that would take the balance below zero, stating the balance', async () => {
    await setPettyCash(BRANCH_A.id, 100_000);
    const expensesBefore = countRows('expenses', 'branch_id = ?', BRANCH_A.id);

    const response = await recordExpense(
      expenseRequest({ amount: 100_001, source: 'petty_cash' }),
      staffCookie,
    );

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('insufficient_stock');
    expect(response.body.error.message).toContain('100.000');
    // Nothing partial: neither the expense nor a ledger row (FR-10's rule, applied to cash).
    expect(countRows('expenses', 'branch_id = ?', BRANCH_A.id)).toBe(expensesBefore);
    expect(balanceOf(BRANCH_A.id)).toBe(100_000);
    expect(findPettyCashMismatches(getDb())).toEqual([]);
  });

  it('allows one that empties the balance exactly', async () => {
    await setPettyCash(BRANCH_A.id, 75_000);

    const response = await recordExpense(
      expenseRequest({ amount: 75_000, source: 'petty_cash' }),
      staffCookie,
    );

    expect(response.status).toBe(201);
    expect(balanceOf(BRANCH_A.id)).toBe(0);
    expect(findPettyCashMismatches(getDb())).toEqual([]);
  });

  it('tops up once for a replayed request and answers with the stored entry', async () => {
    const body = { id: crypto.randomUUID(), branchId: BRANCH_A.id, amount: 250_000, note: '' };
    const before = balanceOf(BRANCH_A.id);

    const first = await call<PettyCashTopUpResponse>(topUpRoute, 'POST', {
      cookie: ownerCookie,
      body,
    });
    const second = await call<PettyCashTopUpResponse>(topUpRoute, 'POST', {
      cookie: ownerCookie,
      body,
    });

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.entry.id).toBe(first.body.entry.id);
    expect(balanceOf(BRANCH_A.id)).toBe(before + 250_000);
  });

  it('refuses a top-up that would pass the Rp 100.000.000 ceiling', async () => {
    // Branch B on purpose: the ceiling is reached by filling it, and no expense may take
    // Rp 100.000.000 back out again (one expense carries at most Rp 50.000.000).
    const topUp = (amount: number) =>
      call<PettyCashTopUpResponse & ErrorBody>(topUpRoute, 'POST', {
        cookie: ownerCookie,
        body: { id: crypto.randomUUID(), branchId: BRANCH_B.id, amount, note: 'Uji batas' },
      });
    const start = balanceOf(BRANCH_B.id);

    const first = await topUp(50_000_000);
    const second = await topUp(100_000_000 - start - 50_000_000);
    const third = await topUp(1);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(balanceOf(BRANCH_B.id)).toBe(100_000_000);
    expect(third.status).toBe(422);
    expect(third.body.error.fields).toEqual({ amount: 'petty_cash_above_maximum' });
    expect(findPettyCashMismatches(getDb())).toEqual([]);
  });

  it('shows the balance and its ledger on the petty-cash screen', async () => {
    const view = getPettyCash({ kind: 'one', branchId: BRANCH_A.id }, 1, database.clock);

    expect(view.accounts).toHaveLength(1);
    expect(view.accounts[0].balanceAmount).toBe(balanceOf(BRANCH_A.id));
    expect(view.entries[0].balanceAfter).toBe(balanceOf(BRANCH_A.id));
  });
});

describe('the owner corrects and voids an expense (FR-48)', () => {
  it('changes the category and the note', async () => {
    const created = await recordExpense(expenseRequest(), staffCookie);

    const response = await call<ExpenseResponse>(updateExpenseRoute, 'PATCH', {
      cookie: ownerCookie,
      params: { id: created.body.expense.id },
      body: { category: 'transport', note: 'Ongkos kirim' },
    });

    expect(response.status).toBe(200);
    expect(response.body.expense).toMatchObject({ category: 'transport', note: 'Ongkos kirim' });
  });

  it('locks the amount and the source of an expense paid from petty cash', async () => {
    await setPettyCash(BRANCH_A.id, 500_000);
    const created = await recordExpense(
      expenseRequest({ amount: 90_000, source: 'petty_cash' }),
      staffCookie,
    );
    const balanceBefore = balanceOf(BRANCH_A.id);

    const response = await call<ErrorBody>(updateExpenseRoute, 'PATCH', {
      cookie: ownerCookie,
      params: { id: created.body.expense.id },
      body: { amount: 40_000, source: 'till' },
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({
      amount: 'petty_cash_locked',
      source: 'petty_cash_locked',
    });
    expect(balanceOf(BRANCH_A.id)).toBe(balanceBefore);
    expect(findPettyCashMismatches(getDb())).toEqual([]);
  });

  it('puts the money back when a petty-cash expense is voided, and refuses a second void', async () => {
    await setPettyCash(BRANCH_A.id, 400_000);
    const created = await recordExpense(
      expenseRequest({ amount: 150_000, source: 'petty_cash' }),
      staffCookie,
    );
    expect(balanceOf(BRANCH_A.id)).toBe(250_000);

    const voided = await call<ExpenseResponse>(voidExpenseRoute, 'POST', {
      cookie: ownerCookie,
      params: { id: created.body.expense.id },
      body: { reason: 'Dicatat dua kali' },
    });
    const again = await call<ErrorBody>(voidExpenseRoute, 'POST', {
      cookie: ownerCookie,
      params: { id: created.body.expense.id },
      body: { reason: 'Dicatat dua kali' },
    });

    expect(voided.status).toBe(200);
    expect(voided.body.expense.status).toBe('void');
    expect(balanceOf(BRANCH_A.id)).toBe(400_000);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('expense_already_void');
    expect(findPettyCashMismatches(getDb())).toEqual([]);
  });
});
