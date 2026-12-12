import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import {
  BRANCH_A,
  call,
  countRows,
  setupTestDatabase,
  signInAs,
  signInAsOwner,
  signInAsStaffA,
  TEST_NOW,
  TEST_TODAY,
  type TestDatabase,
} from '@/test/helpers';
import { POST as createBranchRoute } from '@/app/api/v1/branches/route';
import { POST as decideDepositRoute } from '@/app/api/v1/deposits/[id]/decide/route';
import { POST as submitDepositRoute } from '@/app/api/v1/deposits/route';
import { POST as voidExpenseRoute } from '@/app/api/v1/expenses/[id]/void/route';
import { POST as recordExpenseRoute } from '@/app/api/v1/expenses/route';
import { POST as createStaffRoute } from '@/app/api/v1/staff/route';
import { getDepositDecision, getDepositSheet } from './queries';
import type { DepositResponse, ExpenseResponse } from './schema';

/**
 * Expected cash, the deposit and the owner's decision against a real database (FR-50, FR-51).
 *
 * Each case works on a branch of its own, created through the real endpoints, because FR-51
 * allows one live deposit per branch and business date: a case that needed a second deposit
 * for the same date would be testing the seed rather than the rule.
 */
let database: TestDatabase;
let ownerCookie: string;

type ErrorBody = { error: { code: string; message: string; fields?: Record<string, string> } };

const EVERY_BRANCH = { kind: 'all' } as const;
const STAFF_PASSWORD = 'kata-sandi-uji';

/** A fresh branch with its own staff account, both through the endpoints that own them. */
async function createBranch(code: string): Promise<{ id: string; name: string; cookie: string }> {
  const name = `Cabang Uji ${code}`;
  const branch = await call<{ branch: { id: string } }>(createBranchRoute, 'POST', {
    cookie: ownerCookie,
    body: {
      id: crypto.randomUUID(),
      code,
      name,
      city: 'Bandung',
      taxEnabled: false,
      taxRatePercent: 11,
    },
  });
  expect(branch.status).toBe(201);
  const signInName = `staf.${code.toLowerCase()}@example.com`;
  const account = await call(createStaffRoute, 'POST', {
    cookie: ownerCookie,
    body: {
      id: crypto.randomUUID(),
      displayName: `Staf ${name}`,
      signInName,
      branchId: branch.body.branch.id,
      password: STAFF_PASSWORD,
    },
  });
  expect(account.status).toBe(201);
  return {
    id: branch.body.branch.id,
    name,
    cookie: await signInAs(signInName, STAFF_PASSWORD),
  };
}

/**
 * One completed cash sale, written directly: the FR-50 arithmetic reads `sales` and nothing
 * else, and the PRD's figure of Rp 1.250.000 cannot be reached exactly with the seeded
 * prices. The sale carries no line and no stock movement, so invariant P is untouched.
 */
let saleSequence = 0;

function recordCashSale(branchId: string, totalAmount: number): void {
  saleSequence += 1;
  // `sales_sale_number_unique` is global, and the prefix `UJI` belongs to no seeded branch.
  const number = `UJI-${TEST_TODAY.slice(2).replaceAll('-', '')}-${String(saleSequence).padStart(4, '0')}`;
  getSqlite()
    .prepare(
      `INSERT INTO sales (id, sale_number, branch_id, business_date, completed_at,
         completed_by_id, status, subtotal_amount, discount_type, discount_value,
         discount_amount, promo_id, promo_discount_amount, tax_rate_percent, tax_amount,
         total_amount, currency, payment_method, amount_received, change_amount, voided_at,
         voided_by_id, void_reason, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, (SELECT id FROM users WHERE role = 'owner'), 'completed', ?,
         NULL, NULL, 0, NULL, 0, NULL, 0, ?, 'IDR', 'cash', ?, 0, NULL, NULL, NULL, ?, ?)`,
    )
    .run(
      crypto.randomUUID(),
      number,
      branchId,
      TEST_TODAY,
      TEST_NOW.getTime(),
      totalAmount,
      totalAmount,
      totalAmount,
      TEST_NOW.getTime(),
      TEST_NOW.getTime(),
    );
}

function tillExpense(branchId: string, amount: number) {
  return call<ExpenseResponse>(recordExpenseRoute, 'POST', {
    cookie: ownerCookie,
    body: {
      id: crypto.randomUUID(),
      branchId,
      category: 'transport',
      amount,
      source: 'till',
      note: 'Ongkos kirim',
    },
  });
}

function submitDeposit(cookie: string, body: Record<string, unknown>) {
  return call<DepositResponse & ErrorBody>(submitDepositRoute, 'POST', { cookie, body });
}

function decide(depositId: string, body: Record<string, unknown>) {
  return call<DepositResponse & ErrorBody>(decideDepositRoute, 'POST', {
    cookie: ownerCookie,
    params: { id: depositId },
    body,
  });
}

function outboxRows(event?: string) {
  const rows = getSqlite()
    .prepare(
      `SELECT event, branch_id AS branchId, recipient_role AS role, recipient_label AS label,
              status, message_text AS text, reference_kind AS referenceKind,
              reference_id AS referenceId
         FROM message_outbox ORDER BY id`,
    )
    .all() as {
    event: string;
    branchId: string | null;
    role: string;
    label: string;
    status: string;
    text: string;
    referenceKind: string;
    referenceId: string | null;
  }[];
  return event === undefined ? rows : rows.filter((row) => row.event === event);
}

beforeAll(async () => {
  database = await setupTestDatabase();
  ownerCookie = await signInAsOwner();
});

beforeEach(() => {
  resetRateLimitsForTests();
  database.clock.set(TEST_NOW);
});

afterAll(() => {
  database.cleanup();
});

describe("the PRD's worked example, end to end (FR-50, FR-51)", () => {
  it('computes Rp 1.165.000 expected and a variance of −Rp 5.000', async () => {
    const branch = await createBranch('UA');
    recordCashSale(branch.id, 1_250_000);
    expect((await tillExpense(branch.id, 85_000)).status).toBe(201);

    const sheet = getDepositSheet(branch.id, EVERY_BRANCH, database.clock);
    expect(sheet.expected.cashSalesAmount).toBe(1_250_000);
    expect(sheet.expected.tillExpensesAmount).toBe(85_000);
    expect(sheet.expected.expectedCashAmount).toBe(1_165_000);

    const submitted = await submitDeposit(branch.cookie, {
      id: crypto.randomUUID(),
      amount: 1_160_000,
      note: '',
      expectedCashAmount: 1_165_000,
    });

    expect(submitted.status).toBe(201);
    expect(submitted.body.deposit).toMatchObject({
      amount: 1_160_000,
      expectedCashAmount: 1_165_000,
      varianceAmount: -5_000,
      status: 'submitted',
    });

    // The first outbox event: to the owner, stored, never sent (ADR 0009).
    const submittedMessages = outboxRows('deposit_submitted').filter(
      (row) => row.referenceId === submitted.body.deposit.id,
    );
    expect(submittedMessages).toHaveLength(1);
    expect(submittedMessages[0]).toMatchObject({
      role: 'owner',
      label: 'Pemilik',
      status: 'not_sent',
      referenceKind: 'deposit',
      referenceId: submitted.body.deposit.id,
    });
    expect(submittedMessages[0].text).toContain('1.160.000');

    // The owner sees the same arithmetic and the signed variance, then confirms.
    const decision = getDepositDecision(EVERY_BRANCH, submitted.body.deposit.id);
    expect(decision.expected.expectedCashAmount).toBe(1_165_000);
    expect(decision.currentVarianceAmount).toBe(-5_000);
    expect(decision.hasMoved).toBe(false);

    const confirmed = await decide(submitted.body.deposit.id, {
      decision: 'confirm',
      expectedCashAmount: 1_165_000,
    });
    const again = await decide(submitted.body.deposit.id, {
      decision: 'confirm',
      expectedCashAmount: 1_165_000,
    });

    expect(confirmed.status).toBe(200);
    expect(confirmed.body.deposit.status).toBe('confirmed');
    expect(confirmed.body.deposit.varianceAmount).toBe(-5_000);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('deposit_already_decided');

    // The second outbox event: to the branch's staff, a role and a branch name, no number.
    const decided = outboxRows('deposit_decided').filter(
      (row) => row.referenceId === submitted.body.deposit.id,
    );
    expect(decided).toHaveLength(1);
    expect(decided[0]).toMatchObject({ role: 'staff', status: 'not_sent' });
    expect(decided[0].label).toBe(`Staf ${branch.name}`);
    expect(decided[0].label).not.toMatch(/\d{6}/);
  });

  it('replays the same id and refuses a second deposit for the same date', async () => {
    const branch = await createBranch('UB');
    recordCashSale(branch.id, 300_000);
    const body = {
      id: crypto.randomUUID(),
      amount: 300_000,
      note: '',
      expectedCashAmount: 300_000,
    };

    const first = await submitDeposit(branch.cookie, body);
    const replayed = await submitDeposit(branch.cookie, body);
    const second = await submitDeposit(branch.cookie, { ...body, id: crypto.randomUUID() });

    expect(first.status).toBe(201);
    // The same id again is the stored deposit, not a second one and not an error (FR-17).
    expect(replayed.status).toBe(200);
    expect(replayed.body.deposit.id).toBe(body.id);
    // A different id for a date that already has a live deposit is refused.
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('deposit_already_open');
    expect(countRows('deposits', 'branch_id = ?', branch.id)).toBe(1);
  });
});

describe('the surplus guard and the rejected date (flow 2 4b, FR-51)', () => {
  it('asks for a reason above the tolerance and frees the date after a rejection', async () => {
    const branch = await createBranch('UD');
    recordCashSale(branch.id, 200_000);

    const refused = await submitDeposit(branch.cookie, {
      id: crypto.randomUUID(),
      amount: 1_300_000,
      note: '',
      expectedCashAmount: 200_000,
    });
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields).toEqual({ surplusReason: 'required' });
    expect(countRows('deposits', 'branch_id = ?', branch.id)).toBe(0);

    const accepted = await submitDeposit(branch.cookie, {
      id: crypto.randomUUID(),
      amount: 1_300_000,
      note: '',
      surplusReason: 'Uang kembalian hari sebelumnya ikut disetor',
      expectedCashAmount: 200_000,
    });
    expect(accepted.status).toBe(201);
    expect(accepted.body.deposit.varianceAmount).toBe(1_100_000);

    const rejected = await decide(accepted.body.deposit.id, {
      decision: 'reject',
      rejectReason: 'surplus',
      expectedCashAmount: 200_000,
    });
    expect(rejected.status).toBe(200);
    expect(rejected.body.deposit).toMatchObject({ status: 'rejected', rejectReason: 'surplus' });

    // A rejected deposit does not occupy the date: the branch may send a corrected one.
    const corrected = await submitDeposit(branch.cookie, {
      id: crypto.randomUUID(),
      amount: 200_000,
      note: 'Dikirim ulang',
      expectedCashAmount: 200_000,
    });
    expect(corrected.status).toBe(201);
    expect(corrected.body.deposit.varianceAmount).toBe(0);
  });

  it('refuses a submission whose expected cash is not the server figure', async () => {
    // Cabang Dago, whose today the seed leaves free for exactly this kind of case.
    const staffCookie = await signInAsStaffA();
    const sheet = getDepositSheet(BRANCH_A.id, EVERY_BRANCH, database.clock);
    const before = countRows('deposits', 'branch_id = ?', BRANCH_A.id);

    const response = await submitDeposit(staffCookie, {
      id: crypto.randomUUID(),
      amount: 100_000,
      note: '',
      expectedCashAmount: sheet.expected.expectedCashAmount - 50_000,
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('expected_cash_changed');
    expect(countRows('deposits', 'branch_id = ?', BRANCH_A.id)).toBe(before);
  });
});

describe('the recompute guard on the decision (flow 3 3c)', () => {
  it('refuses the stale figure, then accepts the figure that is true now', async () => {
    const branch = await createBranch('UG');
    recordCashSale(branch.id, 900_000);
    const expense = await tillExpense(branch.id, 100_000);
    expect(expense.status).toBe(201);

    const submitted = await submitDeposit(branch.cookie, {
      id: crypto.randomUUID(),
      amount: 800_000,
      note: '',
      expectedCashAmount: 800_000,
    });
    expect(submitted.status).toBe(201);
    const depositId = submitted.body.deposit.id;

    // The owner opens the decision page — and only then voids the expense behind the figure.
    const rendered = getDepositDecision(EVERY_BRANCH, depositId);
    expect(rendered.expected.expectedCashAmount).toBe(800_000);
    expect(rendered.hasMoved).toBe(false);

    const voided = await call(voidExpenseRoute, 'POST', {
      cookie: ownerCookie,
      params: { id: expense.body.expense.id },
      body: { reason: 'Dicatat dua kali' },
    });
    expect(voided.status).toBe(200);

    const stale = await decide(depositId, { decision: 'confirm', expectedCashAmount: 800_000 });

    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('expected_cash_changed');
    expect(stale.body.error.message).toContain('900.000');
    expect(countRows('deposits', "id = ? AND status = 'submitted'", depositId)).toBe(1);
    expect(outboxRows('deposit_decided').filter((row) => row.referenceId === depositId)).toEqual(
      [],
    );

    // What the page now shows, which is what the owner confirms.
    const recomputed = getDepositDecision(EVERY_BRANCH, depositId);
    expect(recomputed.expected.expectedCashAmount).toBe(900_000);
    expect(recomputed.currentVarianceAmount).toBe(-100_000);
    expect(recomputed.hasMoved).toBe(true);
    // The stored snapshot is untouched: it is what was true when the money was handed over.
    expect(recomputed.deposit.expectedCashAmount).toBe(800_000);
    expect(recomputed.deposit.varianceAmount).toBe(0);

    const confirmed = await decide(depositId, {
      decision: 'confirm',
      expectedCashAmount: 900_000,
    });

    expect(confirmed.status).toBe(200);
    expect(confirmed.body.deposit.status).toBe('confirmed');
    expect(
      outboxRows('deposit_decided').filter((row) => row.referenceId === depositId),
    ).toHaveLength(1);
  });
});
