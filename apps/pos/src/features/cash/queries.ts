import 'server-only';
import { readTransaction, type Executor } from '@/db/client';
import {
  depositVariance,
  expectedCash,
  SURPLUS_TOLERANCE_AMOUNT,
  type DepositStatus,
} from '@/domain/cash';
import { DomainError } from '@/domain/errors';
import {
  businessDateBounds,
  businessDateOf,
  earliestHistoryDate,
  monthStartOf,
  type BusinessDate,
} from '@/domain/time';
import { findBranch } from '@/features/branches/repository';
import type { Clock } from '@/lib/clock';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';
import {
  countDepositRecords,
  countExpenseRecords,
  countPettyCashEntries,
  findDeposit,
  findLastDecidedDeposit,
  findLiveDeposit,
  listDepositRecords,
  listExpenseRecords,
  listPettyCashAccounts,
  listPettyCashEntries,
  sumCashSales,
  sumDepositVariance,
  sumExpenses,
  sumTillExpenses,
  sumWaitingDeposits,
} from './repository';
import {
  DEPOSITS_PAGE_SIZE,
  EXPENSES_PAGE_SIZE,
  PETTY_CASH_PAGE_SIZE,
  type BranchExpenseSheet,
  type DepositDecisionView,
  type DepositList,
  type DepositListParams,
  type DepositSheet,
  type ExpectedCashBreakdown,
  type ExpenseList,
  type ExpenseListParams,
  type PettyCashView,
} from './schema';
import { toDepositView, toExpenseView, toPettyCashEntryView } from './service';

/**
 * The read models of the cash screens (FR-48 to FR-51). Every one takes the `BranchScope`
 * resolved once per request, and none of them selects a cost column: the whole feature is
 * about money that left the branch, never about what a product cost to make.
 */
const safePage = (page: number | undefined) =>
  page !== undefined && Number.isInteger(page) && page >= 1 ? page : 1;

/** **FR-50**, as one read: cash takings minus till spending for one branch and date. */
function readExpectedCash(
  tx: Executor,
  branch: { id: string; name: string; code: string },
  businessDate: BusinessDate,
): ExpectedCashBreakdown {
  const takings = sumCashSales(tx, branch.id, businessDate);
  const spending = sumTillExpenses(tx, branch.id, businessDate);
  return {
    branch,
    businessDate,
    cashSalesAmount: takings.cashSalesAmount,
    cashSaleCount: takings.cashSaleCount,
    tillExpensesAmount: spending.tillExpensesAmount,
    tillExpenseCount: spending.tillExpenseCount,
    expectedCashAmount: expectedCash(takings.cashSalesAmount, spending.tillExpensesAmount),
    currency: 'IDR',
  };
}

function requireBranch(tx: Executor, scope: BranchScope, branchId: string) {
  const branch = findBranch(tx, scope, branchId);
  if (!branch) {
    throw new DomainError('not_found');
  }
  return { id: branch.id, name: branch.name, code: branch.code };
}

/* -------------------------------------------------------------------------- */
/* Expenses                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * `/pengeluaran` (FR-48, FR-49): what this branch spent today, its petty-cash balance, and
 * the day's expenses. Read-only for staff beyond recording a new one.
 */
export function getBranchExpenseSheet(
  branchId: string,
  scope: BranchScope,
  clock: Clock,
): BranchExpenseSheet {
  const businessDate = businessDateOf(clock.now());
  return readTransaction((tx) => {
    const branch = requireBranch(tx, scope, branchId);
    const filters = { from: businessDate, to: businessDate, category: null, source: null };
    const branchScope: BranchScope = { kind: 'one', branchId };
    const totals = sumExpenses(tx, branchScope, filters);
    const accounts = listPettyCashAccounts(
      tx,
      branchScope,
      businessDateBounds(monthStartOf(businessDate)).start.getTime(),
    );
    return {
      branch,
      businessDate,
      pettyCashBalanceAmount: accounts[0]?.balanceAmount ?? 0,
      todayTotalAmount: totals.totalAmount,
      currency: 'IDR',
      rows: listExpenseRecords(tx, branchScope, filters, {
        limit: EXPENSES_PAGE_SIZE,
        offset: 0,
      }).map(toExpenseView),
    };
  });
}

/**
 * `/kelola-pengeluaran` (FR-48): every branch's expenses in a range, filtered by category and
 * source, with the figures the range adds up to. The range defaults to the last 30 business
 * dates, the same default the report page uses.
 */
export function listExpenses(
  params: ExpenseListParams,
  scope: BranchScope,
  clock: Clock,
): ExpenseList {
  const today = businessDateOf(clock.now());
  const earliest = earliestHistoryDate(today);
  const from = params.from ?? earliest;
  const to = params.to ?? today;
  const filters = {
    from: from < earliest ? earliest : from,
    to: to > today ? today : to,
    category: params.category ?? null,
    source: params.source ?? null,
  };
  const page = safePage(params.page);

  return readTransaction((tx) => {
    const totalItems = countExpenseRecords(tx, scope, filters);
    const ids = scopeBranchIds(scope);
    return {
      range: { from: filters.from, to: filters.to },
      category: filters.category,
      source: filters.source,
      branchId: ids !== null && ids.length === 1 ? ids[0] : null,
      page,
      pageSize: EXPENSES_PAGE_SIZE,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / EXPENSES_PAGE_SIZE)),
      totals: sumExpenses(tx, scope, filters),
      rows: listExpenseRecords(tx, scope, filters, {
        limit: EXPENSES_PAGE_SIZE,
        offset: (page - 1) * EXPENSES_PAGE_SIZE,
      }).map(toExpenseView),
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Petty cash                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * `/petty-cash` (FR-49): every branch's balance with this month's movement, and — when
 * exactly one branch is in scope — that branch's ledger with a running balance, newest first.
 *
 * The ledger is computed from `petty_cash_entries` alone, so what the page shows is the sum
 * the balance column is asserted to equal (invariant C).
 */
export function getPettyCash(
  scope: BranchScope,
  page: number | undefined,
  clock: Clock,
): PettyCashView {
  const today = businessDateOf(clock.now());
  const monthStart = businessDateBounds(monthStartOf(today)).start.getTime();
  const current = safePage(page);
  const ids = scopeBranchIds(scope);
  const oneBranchId = ids !== null && ids.length === 1 ? ids[0] : null;

  return readTransaction((tx) => {
    const accounts = listPettyCashAccounts(tx, scope, monthStart).map((row) => ({
      branchId: row.branchId,
      branchName: row.branchName,
      branchCode: row.branchCode,
      isActive: row.isActive === 1,
      balanceAmount: row.balanceAmount,
      currency: 'IDR' as const,
      topUpThisMonthAmount: row.topUpThisMonthAmount,
      spentThisMonthAmount: row.spentThisMonthAmount,
    }));
    const totalItems = oneBranchId === null ? 0 : countPettyCashEntries(tx, oneBranchId);
    return {
      accounts,
      branchId: oneBranchId,
      totalBalanceAmount: accounts.reduce((sum, account) => sum + account.balanceAmount, 0),
      currency: 'IDR',
      page: current,
      pageSize: PETTY_CASH_PAGE_SIZE,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / PETTY_CASH_PAGE_SIZE)),
      entries:
        oneBranchId === null
          ? []
          : listPettyCashEntries(tx, oneBranchId, {
              limit: PETTY_CASH_PAGE_SIZE,
              offset: (current - 1) * PETTY_CASH_PAGE_SIZE,
            }).map(toPettyCashEntryView),
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Deposits                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * `/setor-kas` (FR-50, FR-51): the arithmetic before the field, and the deposit already sent
 * for today if there is one — in which case the screen is read-only and shows its status.
 */
export function getDepositSheet(branchId: string, scope: BranchScope, clock: Clock): DepositSheet {
  const businessDate = businessDateOf(clock.now());
  return readTransaction((tx) => {
    const branch = requireBranch(tx, scope, branchId);
    const live = findLiveDeposit(tx, branchId, businessDate);
    const lastDecided = findLastDecidedDeposit(tx, branchId);
    return {
      expected: readExpectedCash(tx, branch, businessDate),
      deposit: live ? toDepositView(live) : null,
      lastDecided: lastDecided ? toDepositView(lastDecided) : null,
      surplusToleranceAmount: SURPLUS_TOLERANCE_AMOUNT,
    };
  });
}

/** `/setoran-kas` (FR-51): the owner's queue, what waits, and this month's variance. */
export function listDeposits(
  params: DepositListParams,
  scope: BranchScope,
  clock: Clock,
): DepositList {
  const today = businessDateOf(clock.now());
  const filters = { status: (params.status ?? null) as DepositStatus | null };
  const page = safePage(params.page);
  const ids = scopeBranchIds(scope);

  return readTransaction((tx) => {
    const totalItems = countDepositRecords(tx, scope, filters);
    return {
      status: filters.status,
      branchId: ids !== null && ids.length === 1 ? ids[0] : null,
      page,
      pageSize: DEPOSITS_PAGE_SIZE,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / DEPOSITS_PAGE_SIZE)),
      waiting: sumWaitingDeposits(tx, scope),
      varianceThisMonthAmount: sumDepositVariance(tx, scope, monthStartOf(today)),
      currency: 'IDR',
      rows: listDepositRecords(tx, scope, filters, {
        limit: DEPOSITS_PAGE_SIZE,
        offset: (page - 1) * DEPOSITS_PAGE_SIZE,
      }).map(toDepositView),
    };
  });
}

/**
 * `/setoran-kas/[id]` (flow 3 2): the stored deposit beside the FR-50 arithmetic **recomputed
 * now**, which is the figure the decision carries back to the server. `hasMoved` says that a
 * void or a late expense has changed it since the branch submitted, so the screen can show
 * both figures rather than silently replacing one with the other.
 */
export function getDepositDecision(scope: BranchScope, depositId: string): DepositDecisionView {
  return readTransaction((tx) => {
    const record = findDeposit(tx, scope, depositId);
    if (!record) {
      throw new DomainError('not_found');
    }
    const expected = readExpectedCash(
      tx,
      { id: record.branchId, name: record.branchName, code: record.branchCode },
      record.businessDate,
    );
    return {
      deposit: toDepositView(record),
      expected,
      currentVarianceAmount: depositVariance(record.amount, expected.expectedCashAmount),
      hasMoved: expected.expectedCashAmount !== record.expectedCashAmount,
    };
  });
}
