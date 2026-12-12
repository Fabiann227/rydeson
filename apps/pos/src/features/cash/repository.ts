import 'server-only';
import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { alias, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';
import type { Executor } from '@/db/client';
import {
  branches,
  deposits,
  expenses,
  pettyCashAccounts,
  pettyCashEntries,
  sales,
  users,
} from '@/db/schema';
import {
  pettyCashDelta,
  type DepositRejectReason,
  type DepositStatus,
  type ExpenseCategory,
  type ExpenseSource,
  type ExpenseStatus,
  type PettyCashKind,
} from '@/domain/cash';
import type { Role } from '@/domain/permissions';
import type { BusinessDate } from '@/domain/time';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';

/**
 * All SQL for `expenses`, `petty_cash_accounts`, `petty_cash_entries` and `deposits`.
 *
 * It also **reads** two tables it does not own: `branches`, for the name a figure is labelled
 * with, and `sales`, for the cash takings the FR-50 arithmetic starts from. Writes to both
 * belong to their own features; this file never writes outside its four tables.
 *
 * Rule S: a function that reads a branch-owned table takes `scope: BranchScope` after the
 * executor and builds the `branch_id` predicate itself; one that writes takes a `branchId`.
 */

const voiders = alias(users, 'expense_voiders');
const deciders = alias(users, 'deposit_deciders');

/**
 * The `branch_id` predicate of one scope (rule S), for whichever of the four tables is being
 * read. A string is a column expression inside a hand-written query, where the table may
 * carry an alias and the Drizzle column would render the table's real name instead.
 */
function branchFilter(scope: BranchScope, column: AnySQLiteColumn | string): SQL {
  const ids = scopeBranchIds(scope);
  const target = typeof column === 'string' ? sql.raw(column) : column;
  if (ids === null) {
    return sql`1 = 1`;
  }
  return sql`${target} IN (${sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  )})`;
}

/* -------------------------------------------------------------------------- */
/* Expenses (FR-48)                                                           */
/* -------------------------------------------------------------------------- */

export type ExpenseRecord = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  category: ExpenseCategory;
  amount: number;
  source: ExpenseSource;
  note: string;
  status: ExpenseStatus;
  recordedBy: { role: Role; displayName: string };
  recordedAt: Date;
  voidedBy: { role: Role; displayName: string } | null;
  voidedAt: Date | null;
  voidReason: string | null;
};

const expenseColumns = {
  id: expenses.id,
  branchId: expenses.branchId,
  branchName: branches.name,
  branchCode: branches.code,
  businessDate: expenses.businessDate,
  category: expenses.category,
  amount: expenses.amount,
  source: expenses.source,
  note: expenses.note,
  status: expenses.status,
  recordedRole: users.role,
  recordedName: users.displayName,
  recordedAt: expenses.recordedAt,
  voidedRole: voiders.role,
  voidedName: voiders.displayName,
  voidedAt: expenses.voidedAt,
  voidReason: expenses.voidReason,
};

type ExpenseRow = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  category: ExpenseCategory;
  amount: number;
  source: ExpenseSource;
  note: string;
  status: ExpenseStatus;
  recordedRole: Role;
  recordedName: string;
  recordedAt: Date;
  voidedRole: Role | null;
  voidedName: string | null;
  voidedAt: Date | null;
  voidReason: string | null;
};

function toExpenseRecord(row: ExpenseRow): ExpenseRecord {
  return {
    id: row.id,
    branchId: row.branchId,
    branchName: row.branchName,
    branchCode: row.branchCode,
    businessDate: row.businessDate,
    category: row.category,
    amount: row.amount,
    source: row.source,
    note: row.note,
    status: row.status,
    recordedBy: { role: row.recordedRole, displayName: row.recordedName },
    recordedAt: row.recordedAt,
    voidedBy:
      row.voidedRole !== null && row.voidedName !== null
        ? { role: row.voidedRole, displayName: row.voidedName }
        : null,
    voidedAt: row.voidedAt,
    voidReason: row.voidReason,
  };
}

const expenseQuery = (executor: Executor) =>
  executor
    .select(expenseColumns)
    .from(expenses)
    .innerJoin(branches, eq(branches.id, expenses.branchId))
    .innerJoin(users, eq(users.id, expenses.recordedById))
    .leftJoin(voiders, eq(voiders.id, expenses.voidedById));

/** Rule S: another branch's expense is `null`, which the service answers with 404 (FR-41). */
export function findExpense(
  executor: Executor,
  scope: BranchScope,
  expenseId: string,
): ExpenseRecord | null {
  const row = expenseQuery(executor)
    .where(and(eq(expenses.id, expenseId), branchFilter(scope, expenses.branchId)))
    .get();
  return row ? toExpenseRecord(row) : null;
}

export type NewExpense = {
  id: string;
  branchId: string;
  businessDate: BusinessDate;
  category: ExpenseCategory;
  amount: number;
  source: ExpenseSource;
  note: string;
  recordedById: string;
};

export function insertExpense(tx: Executor, input: NewExpense, now: Date): void {
  tx.insert(expenses)
    .values({
      id: input.id,
      branchId: input.branchId,
      businessDate: input.businessDate,
      category: input.category,
      amount: input.amount,
      source: input.source,
      note: input.note,
      status: 'recorded',
      recordedById: input.recordedById,
      recordedAt: now,
      voidedById: null,
      voidedAt: null,
      voidReason: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

/**
 * FR-48, the owner's edit. Guarded on `status = 'recorded'`: zero rows changed means the
 * expense was voided in the meantime, which the service answers `409 expense_already_void`.
 * The branch and the business date are not editable (a trigger refuses the first).
 */
export function updateExpenseFields(
  tx: Executor,
  expenseId: string,
  fields: {
    category?: ExpenseCategory;
    amount?: number;
    source?: ExpenseSource;
    note?: string;
  },
  now: Date,
): boolean {
  const updated = tx
    .update(expenses)
    .set({ ...fields, updatedAt: now })
    .where(and(eq(expenses.id, expenseId), eq(expenses.status, 'recorded')))
    .returning({ id: expenses.id })
    .all();
  return updated.length === 1;
}

/** FR-48: `recorded → void` only, guarded. Zero rows means it was already void. */
export function voidExpense(
  tx: Executor,
  expenseId: string,
  voidedById: string,
  reason: string,
  now: Date,
): boolean {
  const updated = tx
    .update(expenses)
    .set({ status: 'void', voidedById, voidedAt: now, voidReason: reason, updatedAt: now })
    .where(and(eq(expenses.id, expenseId), eq(expenses.status, 'recorded')))
    .returning({ id: expenses.id })
    .all();
  return updated.length === 1;
}

export type ExpenseFilters = {
  from: BusinessDate;
  to: BusinessDate;
  category: ExpenseCategory | null;
  source: ExpenseSource | null;
};

function expenseFilter(scope: BranchScope, filters: ExpenseFilters): SQL {
  const parts: SQL[] = [
    branchFilter(scope, expenses.branchId),
    sql`${expenses.businessDate} BETWEEN ${filters.from} AND ${filters.to}`,
  ];
  if (filters.category !== null) {
    parts.push(sql`${expenses.category} = ${filters.category}`);
  }
  if (filters.source !== null) {
    parts.push(sql`${expenses.source} = ${filters.source}`);
  }
  return sql.join(parts, sql` AND `);
}

/** Newest business date first, then newest within the date (FR-48). */
export function listExpenseRecords(
  executor: Executor,
  scope: BranchScope,
  filters: ExpenseFilters,
  paging: { limit: number; offset: number },
): ExpenseRecord[] {
  return expenseQuery(executor)
    .where(expenseFilter(scope, filters))
    .orderBy(desc(expenses.businessDate), desc(expenses.recordedAt), desc(expenses.id))
    .limit(paging.limit)
    .offset(paging.offset)
    .all()
    .map(toExpenseRecord);
}

export function countExpenseRecords(
  executor: Executor,
  scope: BranchScope,
  filters: ExpenseFilters,
): number {
  const row = executor.get<{ total: number }>(
    sql`SELECT COUNT(*) AS total FROM expenses WHERE ${expenseFilter(scope, filters)}`,
  );
  return row?.total ?? 0;
}

export type ExpenseTotalsRow = {
  totalAmount: number;
  tillAmount: number;
  pettyCashAmount: number;
  voidedCount: number;
  voidedAmount: number;
};

/** The figure band above the list. Voided expenses are counted apart, never inside (FR-48). */
export function sumExpenses(
  executor: Executor,
  scope: BranchScope,
  filters: ExpenseFilters,
): ExpenseTotalsRow {
  const row = executor.get<ExpenseTotalsRow>(sql`
    SELECT COALESCE(SUM(CASE WHEN status = 'recorded' THEN amount END), 0) AS totalAmount,
           COALESCE(SUM(CASE WHEN status = 'recorded' AND source = 'till'
                             THEN amount END), 0) AS tillAmount,
           COALESCE(SUM(CASE WHEN status = 'recorded' AND source = 'petty_cash'
                             THEN amount END), 0) AS pettyCashAmount,
           COUNT(CASE WHEN status = 'void' THEN 1 END) AS voidedCount,
           COALESCE(SUM(CASE WHEN status = 'void' THEN amount END), 0) AS voidedAmount
      FROM expenses
     WHERE ${expenseFilter(scope, filters)}
  `);
  return (
    row ?? { totalAmount: 0, tillAmount: 0, pettyCashAmount: 0, voidedCount: 0, voidedAmount: 0 }
  );
}

/** FR-59: expenses by category for a range, every category the range used. */
export function sumExpensesByCategory(
  executor: Executor,
  scope: BranchScope,
  range: { from: BusinessDate; to: BusinessDate },
): { category: ExpenseCategory; amount: number; count: number }[] {
  return executor.all<{ category: ExpenseCategory; amount: number; count: number }>(sql`
    SELECT category, SUM(amount) AS amount, COUNT(*) AS count
      FROM expenses
     WHERE ${branchFilter(scope, expenses.branchId)}
       AND business_date BETWEEN ${range.from} AND ${range.to}
       AND status = 'recorded'
     GROUP BY category
  `);
}

/** FR-59: the same split per branch, so a branch with no expenses can be shown as zero. */
export function sumExpensesByBranch(
  executor: Executor,
  scope: BranchScope,
  range: { from: BusinessDate; to: BusinessDate },
): { branchId: string; amount: number; tillAmount: number; pettyCashAmount: number }[] {
  return executor.all<{
    branchId: string;
    amount: number;
    tillAmount: number;
    pettyCashAmount: number;
  }>(sql`
    SELECT branch_id AS branchId, SUM(amount) AS amount,
           COALESCE(SUM(CASE WHEN source = 'till' THEN amount END), 0) AS tillAmount,
           COALESCE(SUM(CASE WHEN source = 'petty_cash' THEN amount END), 0) AS pettyCashAmount
      FROM expenses
     WHERE ${branchFilter(scope, expenses.branchId)}
       AND business_date BETWEEN ${range.from} AND ${range.to}
       AND status = 'recorded'
     GROUP BY branch_id
  `);
}

/* -------------------------------------------------------------------------- */
/* Expected cash (FR-50)                                                      */
/* -------------------------------------------------------------------------- */

export type CashTakings = { cashSalesAmount: number; cashSaleCount: number };

/**
 * **FR-50, the first half.** The totals of one branch's non-void cash sales on one business
 * date. `sales` belongs to `features/checkout`; this file only reads it, and only these two
 * figures.
 */
export function sumCashSales(
  executor: Executor,
  branchId: string,
  businessDate: BusinessDate,
): CashTakings {
  const row = executor
    .select({
      cashSalesAmount: sql<number>`COALESCE(SUM(${sales.totalAmount}), 0)`,
      cashSaleCount: sql<number>`COUNT(*)`,
    })
    .from(sales)
    .where(
      and(
        eq(sales.branchId, branchId),
        eq(sales.businessDate, businessDate),
        eq(sales.status, 'completed'),
        eq(sales.paymentMethod, 'cash'),
      ),
    )
    .get();
  return row ?? { cashSalesAmount: 0, cashSaleCount: 0 };
}

export type TillSpending = { tillExpensesAmount: number; tillExpenseCount: number };

/** **FR-50, the second half.** Non-void expenses of that branch and date paid from the till. */
export function sumTillExpenses(
  executor: Executor,
  branchId: string,
  businessDate: BusinessDate,
): TillSpending {
  const row = executor
    .select({
      tillExpensesAmount: sql<number>`COALESCE(SUM(${expenses.amount}), 0)`,
      tillExpenseCount: sql<number>`COUNT(*)`,
    })
    .from(expenses)
    .where(
      and(
        eq(expenses.branchId, branchId),
        eq(expenses.businessDate, businessDate),
        eq(expenses.status, 'recorded'),
        eq(expenses.source, 'till'),
      ),
    )
    .get();
  return row ?? { tillExpensesAmount: 0, tillExpenseCount: 0 };
}

/* -------------------------------------------------------------------------- */
/* Petty cash (FR-49, invariant C)                                            */
/* -------------------------------------------------------------------------- */

export type PettyCashMovement = {
  branchId: string;
  kind: PettyCashKind;
  /** The absolute amount; the sign comes from the kind (`domain/cash.pettyCashDelta`). */
  amount: number;
  /** `null` only for a top-up, as the table's CHECK requires. */
  expenseId: string | null;
  note: string;
  userId: string;
  /** The client's request id, on a top-up only: its replay guard. */
  idempotencyKey: string | null;
  now: Date;
};

export type PettyCashOutcome =
  | { applied: true; entryId: number; balanceAmount: number }
  /** `balance` is `null` when the branch has no petty-cash account row at all. */
  | { applied: false; balance: number | null };

/**
 * **The only writer of petty cash.** Inside the caller's transaction it moves the maintained
 * balance and appends the ledger row together, so **invariant C** holds at all times:
 * `petty_cash_accounts.balance_amount` equals the sum of `amount_delta` for that branch.
 *
 * The update is conditional and names the branch (the shape of architecture 6.5, shared with
 * the two stock ledgers), so two branches spending their own petty cash both succeed while
 * two expenses emptying the same balance cannot. Zero rows changed means too little at that
 * branch or no account row, and nothing is written.
 */
export function applyPettyCashEntry(tx: Executor, input: PettyCashMovement): PettyCashOutcome {
  const delta = pettyCashDelta(input.kind, input.amount);
  const updated = tx
    .update(pettyCashAccounts)
    .set({
      balanceAmount: sql`${pettyCashAccounts.balanceAmount} + ${delta}`,
      updatedAt: input.now,
    })
    .where(
      and(
        eq(pettyCashAccounts.branchId, input.branchId),
        sql`${pettyCashAccounts.balanceAmount} + ${delta} >= 0`,
      ),
    )
    .returning({ balanceAmount: pettyCashAccounts.balanceAmount })
    .get();

  if (!updated) {
    return { applied: false, balance: findPettyCashBalance(tx, input.branchId) };
  }

  const entry = tx
    .insert(pettyCashEntries)
    .values({
      branchId: input.branchId,
      kind: input.kind,
      amountDelta: delta,
      expenseId: input.expenseId,
      note: input.note,
      userId: input.userId,
      idempotencyKey: input.idempotencyKey,
      createdAt: input.now,
    })
    .returning({ id: pettyCashEntries.id })
    .get();

  return { applied: true, entryId: entry.id, balanceAmount: updated.balanceAmount };
}

export function findPettyCashBalance(executor: Executor, branchId: string): number | null {
  const row = executor
    .select({ balanceAmount: pettyCashAccounts.balanceAmount })
    .from(pettyCashAccounts)
    .where(eq(pettyCashAccounts.branchId, branchId))
    .get();
  return row?.balanceAmount ?? null;
}

/** Which top-up, if any, already carries this client-made key (FR-49 replay). */
export function findPettyCashEntryKey(
  executor: Executor,
  idempotencyKey: string,
): { id: number; branchId: string } | null {
  const row = executor
    .select({ id: pettyCashEntries.id, branchId: pettyCashEntries.branchId })
    .from(pettyCashEntries)
    .where(eq(pettyCashEntries.idempotencyKey, idempotencyKey))
    .get();
  return row ?? null;
}

export type PettyCashEntryRecord = {
  id: number;
  branchId: string;
  branchName: string;
  kind: PettyCashKind;
  amountDelta: number;
  expenseId: string | null;
  note: string;
  recordedBy: { role: Role; displayName: string };
  createdAt: Date;
  balanceAfter: number;
};

type PettyCashEntryRow = {
  id: number;
  branch_id: string;
  branch_name: string;
  kind: PettyCashKind;
  amount_delta: number;
  expense_id: string | null;
  note: string;
  user_role: Role;
  user_display_name: string;
  created_at: number;
  balance_after: number;
};

function toPettyCashEntryRecord(row: PettyCashEntryRow): PettyCashEntryRecord {
  return {
    id: row.id,
    branchId: row.branch_id,
    branchName: row.branch_name,
    kind: row.kind,
    amountDelta: row.amount_delta,
    expenseId: row.expense_id,
    note: row.note,
    recordedBy: { role: row.user_role, displayName: row.user_display_name },
    createdAt: new Date(row.created_at),
    balanceAfter: row.balance_after,
  };
}

/**
 * One branch's ledger with its running balance, computed at read time and not stored. The
 * window must see the whole ledger of that branch before any page is applied, so it sits in
 * a subquery — the same shape as the two stock cards.
 */
function selectPettyCashLedger(executor: Executor, branchId: string, tail: SQL) {
  return executor.all<PettyCashEntryRow>(sql`
    SELECT entry.id, entry.branch_id, branches.name AS branch_name, entry.kind,
           entry.amount_delta, entry.expense_id, entry.note,
           users.role AS user_role, users.display_name AS user_display_name,
           entry.created_at, entry.balance_after
      FROM (SELECT petty_cash_entries.*,
                   SUM(amount_delta) OVER (ORDER BY id) AS balance_after
              FROM petty_cash_entries
             WHERE branch_id = ${branchId}) AS entry
      JOIN branches ON branches.id = entry.branch_id
      JOIN users ON users.id = entry.user_id
     ${tail}
  `);
}

export function listPettyCashEntries(
  executor: Executor,
  branchId: string,
  paging: { limit: number; offset: number },
): PettyCashEntryRecord[] {
  return selectPettyCashLedger(
    executor,
    branchId,
    sql`ORDER BY entry.id DESC LIMIT ${paging.limit} OFFSET ${paging.offset}`,
  ).map(toPettyCashEntryRecord);
}

export function findPettyCashEntry(
  executor: Executor,
  branchId: string,
  entryId: number,
): PettyCashEntryRecord | null {
  const rows = selectPettyCashLedger(executor, branchId, sql`WHERE entry.id = ${entryId}`);
  return rows.length === 1 ? toPettyCashEntryRecord(rows[0]) : null;
}

export function countPettyCashEntries(executor: Executor, branchId: string): number {
  const row = executor.get<{ total: number }>(
    sql`SELECT COUNT(*) AS total FROM petty_cash_entries WHERE branch_id = ${branchId}`,
  );
  return row?.total ?? 0;
}

export type PettyCashAccountRow = {
  branchId: string;
  branchName: string;
  branchCode: string;
  isActive: number;
  balanceAmount: number;
  topUpThisMonthAmount: number;
  spentThisMonthAmount: number;
};

/**
 * Every petty-cash account in scope, lowest balance first (04-ui-plan.md 13.18). The two
 * month figures come from the ledger, so they agree with the balance by construction.
 * `monthStart` is the first instant of this calendar month in WIB, as epoch milliseconds.
 */
export function listPettyCashAccounts(
  executor: Executor,
  scope: BranchScope,
  monthStart: number,
): PettyCashAccountRow[] {
  return executor.all<PettyCashAccountRow>(sql`
    SELECT account.branch_id AS branchId, branches.name AS branchName,
           branches.code AS branchCode, branches.is_active AS isActive,
           account.balance_amount AS balanceAmount,
           COALESCE((SELECT SUM(amount_delta) FROM petty_cash_entries AS entry
                      WHERE entry.branch_id = account.branch_id AND entry.kind = 'top_up'
                        AND entry.created_at >= ${monthStart}), 0) AS topUpThisMonthAmount,
           COALESCE((SELECT -SUM(amount_delta) FROM petty_cash_entries AS entry
                      WHERE entry.branch_id = account.branch_id AND entry.kind = 'expense'
                        AND entry.created_at >= ${monthStart}), 0) AS spentThisMonthAmount
      FROM petty_cash_accounts AS account
      JOIN branches ON branches.id = account.branch_id
     WHERE ${branchFilter(scope, 'account.branch_id')}
     ORDER BY account.balance_amount ASC, branches.code ASC
  `);
}

/* -------------------------------------------------------------------------- */
/* Deposits (FR-50, FR-51)                                                    */
/* -------------------------------------------------------------------------- */

export type DepositRecord = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  amount: number;
  note: string;
  status: DepositStatus;
  expectedCashAmount: number;
  varianceAmount: number;
  surplusReason: string | null;
  rejectReason: DepositRejectReason | null;
  submittedBy: { role: Role; displayName: string };
  submittedAt: Date;
  decidedBy: { role: Role; displayName: string } | null;
  decidedAt: Date | null;
};

const depositColumns = {
  id: deposits.id,
  branchId: deposits.branchId,
  branchName: branches.name,
  branchCode: branches.code,
  businessDate: deposits.businessDate,
  amount: deposits.amount,
  note: deposits.note,
  status: deposits.status,
  expectedCashAmount: deposits.expectedCashAmount,
  varianceAmount: deposits.varianceAmount,
  surplusReason: deposits.surplusReason,
  rejectReason: deposits.rejectReason,
  submittedRole: users.role,
  submittedName: users.displayName,
  submittedAt: deposits.submittedAt,
  decidedRole: deciders.role,
  decidedName: deciders.displayName,
  decidedAt: deposits.decidedAt,
};

type DepositRow = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  amount: number;
  note: string;
  status: DepositStatus;
  expectedCashAmount: number;
  varianceAmount: number;
  surplusReason: string | null;
  rejectReason: DepositRejectReason | null;
  submittedRole: Role;
  submittedName: string;
  submittedAt: Date;
  decidedRole: Role | null;
  decidedName: string | null;
  decidedAt: Date | null;
};

function toDepositRecord(row: DepositRow): DepositRecord {
  return {
    id: row.id,
    branchId: row.branchId,
    branchName: row.branchName,
    branchCode: row.branchCode,
    businessDate: row.businessDate,
    amount: row.amount,
    note: row.note,
    status: row.status,
    expectedCashAmount: row.expectedCashAmount,
    varianceAmount: row.varianceAmount,
    surplusReason: row.surplusReason,
    rejectReason: row.rejectReason,
    submittedBy: { role: row.submittedRole, displayName: row.submittedName },
    submittedAt: row.submittedAt,
    decidedBy:
      row.decidedRole !== null && row.decidedName !== null
        ? { role: row.decidedRole, displayName: row.decidedName }
        : null,
    decidedAt: row.decidedAt,
  };
}

const depositQuery = (executor: Executor) =>
  executor
    .select(depositColumns)
    .from(deposits)
    .innerJoin(branches, eq(branches.id, deposits.branchId))
    .innerJoin(users, eq(users.id, deposits.submittedById))
    .leftJoin(deciders, eq(deciders.id, deposits.decidedById));

/** Rule S: another branch's deposit is `null`, answered as 404 (FR-41). */
export function findDeposit(
  executor: Executor,
  scope: BranchScope,
  depositId: string,
): DepositRecord | null {
  const row = depositQuery(executor)
    .where(and(eq(deposits.id, depositId), branchFilter(scope, deposits.branchId)))
    .get();
  return row ? toDepositRecord(row) : null;
}

/**
 * FR-51: the one deposit that occupies a branch and business date. A rejected one does not
 * occupy it, which is what the partial unique index says and how a branch may send a
 * corrected deposit after a rejection.
 */
export function findLiveDeposit(
  executor: Executor,
  branchId: string,
  businessDate: BusinessDate,
): DepositRecord | null {
  const row = depositQuery(executor)
    .where(
      and(
        eq(deposits.branchId, branchId),
        eq(deposits.businessDate, businessDate),
        sql`${deposits.status} <> 'rejected'`,
      ),
    )
    .get();
  return row ? toDepositRecord(row) : null;
}

/** The newest decided deposit of one branch: how the branch learns the owner's answer. */
export function findLastDecidedDeposit(executor: Executor, branchId: string): DepositRecord | null {
  const row = depositQuery(executor)
    .where(and(eq(deposits.branchId, branchId), sql`${deposits.status} <> 'submitted'`))
    .orderBy(desc(deposits.decidedAt))
    .get();
  return row ? toDepositRecord(row) : null;
}

export type NewDeposit = {
  id: string;
  branchId: string;
  businessDate: BusinessDate;
  amount: number;
  note: string;
  expectedCashAmount: number;
  varianceAmount: number;
  surplusReason: string | null;
  submittedById: string;
};

export function insertDeposit(tx: Executor, input: NewDeposit, now: Date): void {
  tx.insert(deposits)
    .values({
      id: input.id,
      branchId: input.branchId,
      businessDate: input.businessDate,
      amount: input.amount,
      note: input.note,
      status: 'submitted',
      expectedCashAmount: input.expectedCashAmount,
      varianceAmount: input.varianceAmount,
      surplusReason: input.surplusReason,
      rejectReason: null,
      submittedById: input.submittedById,
      submittedAt: now,
      decidedById: null,
      decidedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

/**
 * FR-51: `submitted → confirmed` or `submitted → rejected` only, guarded. Zero rows changed
 * means another session decided it already (`409 deposit_already_decided`).
 *
 * The expected-cash snapshot and the variance are **not** rewritten: they record what was
 * true when the branch handed the money over, and the owner's screen shows today's
 * recomputed figure beside them.
 */
export function decideDepositStatus(
  tx: Executor,
  depositId: string,
  decision: {
    status: Exclude<DepositStatus, 'submitted'>;
    rejectReason: DepositRejectReason | null;
  },
  decidedById: string,
  now: Date,
): boolean {
  const updated = tx
    .update(deposits)
    .set({
      status: decision.status,
      rejectReason: decision.rejectReason,
      decidedById,
      decidedAt: now,
      updatedAt: now,
    })
    .where(and(eq(deposits.id, depositId), eq(deposits.status, 'submitted')))
    .returning({ id: deposits.id })
    .all();
  return updated.length === 1;
}

export type DepositFilters = { status: DepositStatus | null };

function depositFilter(scope: BranchScope, filters: DepositFilters): SQL {
  const parts: SQL[] = [branchFilter(scope, deposits.branchId)];
  if (filters.status !== null) {
    parts.push(sql`${deposits.status} = ${filters.status}`);
  }
  return sql.join(parts, sql` AND `);
}

/**
 * The owner's queue (flow 3 1): what waits for a decision first, oldest first inside each
 * group, because a queue is read from its head.
 */
export function listDepositRecords(
  executor: Executor,
  scope: BranchScope,
  filters: DepositFilters,
  paging: { limit: number; offset: number },
): DepositRecord[] {
  return depositQuery(executor)
    .where(depositFilter(scope, filters))
    .orderBy(
      sql`${deposits.status} <> 'submitted'`,
      sql`${deposits.businessDate} ASC`,
      sql`${deposits.submittedAt} ASC`,
    )
    .limit(paging.limit)
    .offset(paging.offset)
    .all()
    .map(toDepositRecord);
}

export function countDepositRecords(
  executor: Executor,
  scope: BranchScope,
  filters: DepositFilters,
): number {
  const row = executor.get<{ total: number }>(
    sql`SELECT COUNT(*) AS total FROM deposits WHERE ${depositFilter(scope, filters)}`,
  );
  return row?.total ?? 0;
}

/** FR-31: how many deposits wait for the owner, and what they are worth. */
export function sumWaitingDeposits(
  executor: Executor,
  scope: BranchScope,
): { count: number; amount: number } {
  const row = executor
    .select({
      count: sql<number>`COUNT(*)`,
      amount: sql<number>`COALESCE(SUM(${deposits.amount}), 0)`,
    })
    .from(deposits)
    .where(and(eq(deposits.status, 'submitted'), branchFilter(scope, deposits.branchId)))
    .get();
  return row ?? { count: 0, amount: 0 };
}

/** The signed sum of the variances of the deposits decided this calendar month (plan 13.19). */
export function sumDepositVariance(
  executor: Executor,
  scope: BranchScope,
  from: BusinessDate,
): number {
  const row = executor.get<{ total: number }>(sql`
    SELECT COALESCE(SUM(variance_amount), 0) AS total
      FROM deposits
     WHERE ${branchFilter(scope, deposits.branchId)}
       AND status = 'confirmed' AND business_date >= ${from}
  `);
  return row?.total ?? 0;
}
