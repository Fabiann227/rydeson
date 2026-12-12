import 'server-only';
import { writeTransaction, type Executor } from '@/db/client';
import {
  depositVariance,
  expectedCash,
  MAX_DEPOSIT_AMOUNT,
  requiresSurplusReason,
  type ExpenseCategory,
  type ExpenseSource,
} from '@/domain/cash';
import { DomainError, validationError } from '@/domain/errors';
import type { Locale } from '@/domain/format';
import { businessDateOf, type BusinessDate } from '@/domain/time';
import { appendActivity } from '@/features/activity/repository';
import { findBranch } from '@/features/branches/repository';
import type { Actor } from '@/lib/actor';
import { consumeCap } from '@/lib/caps';
import type { Clock } from '@/lib/clock';
import { ALL_BRANCHES, type BranchScope } from '@/lib/scope';
import { appendDepositDecided, appendDepositSubmitted } from './notifications';
import {
  applyPettyCashEntry,
  decideDepositStatus,
  findDeposit,
  findExpense,
  findLiveDeposit,
  findPettyCashBalance,
  findPettyCashEntry,
  findPettyCashEntryKey,
  insertDeposit,
  insertExpense,
  sumCashSales,
  sumTillExpenses,
  updateExpenseFields,
  voidExpense,
  type DepositRecord,
  type ExpenseRecord,
  type PettyCashEntryRecord,
} from './repository';
import type {
  DepositDecisionRequest,
  DepositRequest,
  DepositResponse,
  DepositView,
  ExpenseRequest,
  ExpenseResponse,
  ExpenseUpdateRequest,
  ExpenseView,
  ExpenseVoidRequest,
  PettyCashEntryView,
  PettyCashTopUpRequest,
  PettyCashTopUpResponse,
} from './schema';

/**
 * The cash use cases (FR-48 to FR-51). Each one is a single `BEGIN IMMEDIATE` transaction, so
 * the expense, the petty-cash balance, its ledger row, the activity entry and the outbox
 * message are committed together or not at all.
 */

export function toExpenseView(record: ExpenseRecord): ExpenseView {
  return {
    ...record,
    currency: 'IDR',
    recordedAt: record.recordedAt.toISOString(),
    voidedAt: record.voidedAt?.toISOString() ?? null,
  };
}

export function toDepositView(record: DepositRecord): DepositView {
  return {
    ...record,
    currency: 'IDR',
    submittedAt: record.submittedAt.toISOString(),
    decidedAt: record.decidedAt?.toISOString() ?? null,
  };
}

export function toPettyCashEntryView(record: PettyCashEntryRecord): PettyCashEntryView {
  return { ...record, currency: 'IDR', createdAt: record.createdAt.toISOString() };
}

/** A branch that must exist and accept new records (FR-38). */
function requireUsableBranch(tx: Executor, branchId: string) {
  const branch = findBranch(tx, ALL_BRANCHES, branchId);
  if (!branch) {
    throw new DomainError('not_found');
  }
  if (!branch.isActive) {
    throw new DomainError('branch_inactive');
  }
  return branch;
}

/** FR-49, flow 2 3a: the refusal that states the balance the branch actually holds. */
function pettyCashTooLow(branchName: string, balance: number | null): DomainError {
  return new DomainError('insufficient_stock', {
    details: { kind: 'petty_cash_below_zero', branchName, balanceAmount: balance ?? 0 },
  });
}

function readExpense(tx: Executor, expenseId: string): ExpenseView {
  const record = findExpense(tx, ALL_BRANCHES, expenseId);
  if (!record) {
    throw new Error('The expense that was just written could not be read back');
  }
  return toExpenseView(record);
}

function readDeposit(tx: Executor, depositId: string): DepositView {
  const record = findDeposit(tx, ALL_BRANCHES, depositId);
  if (!record) {
    throw new Error('The deposit that was just written could not be read back');
  }
  return toDepositView(record);
}

/* -------------------------------------------------------------------------- */
/* Expenses (FR-48, FR-49)                                                    */
/* -------------------------------------------------------------------------- */

/**
 * FR-48: one expense for one branch, with the business date from the server clock. An expense
 * paid from petty cash also moves that branch's balance, under the guarded update of
 * `applyPettyCashEntry`; a balance that would go below 0 refuses the whole request and
 * records nothing (flow 2 3a).
 *
 * The client's `id` is the primary key, so a resend after a lost answer returns the stored
 * expense and spends nothing twice.
 */
export function recordExpense(
  input: ExpenseRequest,
  branchId: string,
  actor: Actor,
  clock: Clock,
): { expense: ExpenseResponse; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findExpense(tx, ALL_BRANCHES, input.id);
    if (existing) {
      if (existing.branchId !== branchId) {
        // The same id at another branch is answered exactly like an unknown one (FR-41).
        throw new DomainError('not_found');
      }
      return { expense: { expense: toExpenseView(existing) }, replayed: true };
    }

    const now = clock.now();
    const businessDate: BusinessDate = businessDateOf(now);
    const branch = requireUsableBranch(tx, branchId);
    consumeCap(tx, 'expenses', now);

    insertExpense(
      tx,
      {
        id: input.id,
        branchId,
        businessDate,
        category: input.category,
        amount: input.amount,
        source: input.source,
        note: input.note,
        recordedById: actor.userId,
      },
      now,
    );

    if (input.source === 'petty_cash') {
      const outcome = applyPettyCashEntry(tx, {
        branchId,
        kind: 'expense',
        amount: input.amount,
        expenseId: input.id,
        note: input.note,
        userId: actor.userId,
        idempotencyKey: null,
        now,
      });
      if (!outcome.applied) {
        throw pettyCashTooLow(branch.name, outcome.balance);
      }
    }

    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId,
      action: 'expense_recorded',
      recordKind: 'expense',
      recordId: input.id,
      now,
    });
    return { expense: { expense: readExpense(tx, input.id) }, replayed: false };
  });
}

/**
 * FR-48, the owner's edit. The category and the note are always editable; the amount and the
 * source are editable only while no petty-cash ledger row depends on them.
 *
 * `petty_cash_entries` is append-only and holds at most one `expense` row per expense, so the
 * money a petty-cash expense took out cannot be amended without inventing a second kind of
 * row: an expense already paid from petty cash is corrected by voiding it — which appends the
 * reversal — and recording it again. The field reason is `petty_cash_locked`.
 *
 * An expense moved from the till **to** petty cash charges the balance now, with the same
 * guard as a new one.
 */
export function updateExpense(
  expenseId: string,
  input: ExpenseUpdateRequest,
  scope: BranchScope,
  actor: Actor,
  clock: Clock,
): ExpenseResponse {
  return writeTransaction((tx) => {
    const record = findExpense(tx, scope, expenseId);
    if (!record) {
      throw new DomainError('not_found');
    }
    if (record.status !== 'recorded') {
      throw new DomainError('expense_already_void');
    }

    const now = clock.now();
    const category: ExpenseCategory = input.category ?? record.category;
    const amount = input.amount ?? record.amount;
    const source: ExpenseSource = input.source ?? record.source;
    const note = input.note ?? record.note;

    if (record.source === 'petty_cash') {
      const locked: Record<string, string> = {};
      if (amount !== record.amount) {
        locked.amount = 'petty_cash_locked';
      }
      if (source !== record.source) {
        locked.source = 'petty_cash_locked';
      }
      if (Object.keys(locked).length > 0) {
        throw validationError(locked);
      }
    }

    if (record.source === 'till' && source === 'petty_cash') {
      const outcome = applyPettyCashEntry(tx, {
        branchId: record.branchId,
        kind: 'expense',
        amount,
        expenseId: record.id,
        note,
        userId: actor.userId,
        idempotencyKey: null,
        now,
      });
      if (!outcome.applied) {
        throw pettyCashTooLow(record.branchName, outcome.balance);
      }
    }

    if (!updateExpenseFields(tx, record.id, { category, amount, source, note }, now)) {
      throw new DomainError('expense_already_void');
    }
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: record.branchId,
      action: 'expense_updated',
      recordKind: 'expense',
      recordId: record.id,
      now,
    });
    return { expense: readExpense(tx, record.id) };
  });
}

/**
 * FR-48: `recorded → void`, guarded, so a second void answers `409 expense_already_void`
 * rather than paying the money back twice. A voided petty-cash expense appends its
 * `expense_void` reversal in the same transaction, which is what keeps invariant C true and
 * puts the money back on the branch's balance.
 *
 * A voided expense no longer counts towards the expected cash of its branch and date (FR-50),
 * which is why the owner's decision screen recomputes the figure (flow 3 3c).
 */
export function voidExpenseById(
  expenseId: string,
  input: ExpenseVoidRequest,
  scope: BranchScope,
  actor: Actor,
  clock: Clock,
): ExpenseResponse {
  return writeTransaction((tx) => {
    const record = findExpense(tx, scope, expenseId);
    if (!record) {
      throw new DomainError('not_found');
    }
    const now = clock.now();
    if (!voidExpense(tx, record.id, actor.userId, input.reason, now)) {
      throw new DomainError('expense_already_void');
    }

    if (record.source === 'petty_cash') {
      const outcome = applyPettyCashEntry(tx, {
        branchId: record.branchId,
        kind: 'expense_void',
        amount: record.amount,
        expenseId: record.id,
        note: input.reason,
        userId: actor.userId,
        idempotencyKey: null,
        now,
      });
      if (!outcome.applied) {
        // A positive delta can only fail when the branch has no account row, which the
        // branch's own creation guarantees it has.
        throw new Error(`No petty_cash_accounts row for branch ${record.branchId}`);
      }
    }

    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: record.branchId,
      action: 'expense_voided',
      recordKind: 'expense',
      recordId: record.id,
      now,
    });
    return { expense: readExpense(tx, record.id) };
  });
}

/* -------------------------------------------------------------------------- */
/* Petty cash (FR-49)                                                        */
/* -------------------------------------------------------------------------- */

/**
 * FR-49: the owner puts money into one branch's petty cash. The client's `id` is the ledger
 * row's idempotency key, so a resend tops up once.
 */
export function topUpPettyCash(
  input: PettyCashTopUpRequest,
  actor: Actor,
  clock: Clock,
): { result: PettyCashTopUpResponse; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findPettyCashEntryKey(tx, input.id);
    if (existing) {
      const stored = findPettyCashEntry(tx, existing.branchId, existing.id);
      if (!stored) {
        throw new Error('The petty-cash entry that was just written could not be read back');
      }
      return {
        result: { entry: toPettyCashEntryView(stored), balanceAmount: stored.balanceAfter },
        replayed: true,
      };
    }

    const now = clock.now();
    requireUsableBranch(tx, input.branchId);
    const balance = findPettyCashBalance(tx, input.branchId);
    if (balance === null) {
      throw new Error(`No petty_cash_accounts row for branch ${input.branchId}`);
    }
    if (balance + input.amount > MAX_DEPOSIT_AMOUNT) {
      throw validationError({ amount: 'petty_cash_above_maximum' });
    }

    const outcome = applyPettyCashEntry(tx, {
      branchId: input.branchId,
      kind: 'top_up',
      amount: input.amount,
      expenseId: null,
      note: input.note,
      userId: actor.userId,
      idempotencyKey: input.id,
      now,
    });
    if (!outcome.applied) {
      throw new Error(`The petty-cash top-up for branch ${input.branchId} could not be applied`);
    }

    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: input.branchId,
      action: 'petty_cash_topped_up',
      recordKind: 'petty_cash_entry',
      recordId: String(outcome.entryId),
      now,
    });
    const stored = findPettyCashEntry(tx, input.branchId, outcome.entryId);
    if (!stored) {
      throw new Error('The petty-cash entry that was just written could not be read back');
    }
    return {
      result: { entry: toPettyCashEntryView(stored), balanceAmount: outcome.balanceAmount },
      replayed: false,
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Deposits (FR-50, FR-51)                                                   */
/* -------------------------------------------------------------------------- */

/** FR-50, inside a transaction: the figure as it stands right now. */
function recomputeExpectedCash(
  tx: Executor,
  branchId: string,
  businessDate: BusinessDate,
): { expectedCashAmount: number; cashSalesAmount: number } {
  const takings = sumCashSales(tx, branchId, businessDate);
  const spending = sumTillExpenses(tx, branchId, businessDate);
  return {
    expectedCashAmount: expectedCash(takings.cashSalesAmount, spending.tillExpensesAmount),
    cashSalesAmount: takings.cashSalesAmount,
  };
}

function expectedCashMoved(expectedCashAmount: number, depositedAmount: number): DomainError {
  return new DomainError('expected_cash_changed', {
    details: {
      kind: 'expected_cash_changed',
      expectedCashAmount,
      varianceAmount: depositVariance(depositedAmount, expectedCashAmount),
    },
  });
}

/**
 * FR-50, FR-51: the branch hands over the day's cash. The branch and the business date come
 * from the session and the server clock and are never in the request (flow 2 4c).
 *
 * `expectedCashAmount` is the figure the screen showed. The server recomputes it inside the
 * transaction and answers `409 expected_cash_changed` when it has moved, so the stored
 * snapshot — which the database ties to the variance with a CHECK — is always a figure that
 * was true at the moment of submission.
 *
 * A surplus beyond the tolerance, or nothing at all on a day that took cash, needs a written
 * reason (flow 2 4b). One live deposit per branch and date: a second one answers
 * `409 deposit_already_open`, and a rejected one leaves the date free again.
 */
export function submitDeposit(
  input: DepositRequest,
  branchId: string,
  actor: Actor,
  locale: Locale,
  clock: Clock,
): { deposit: DepositResponse; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findDeposit(tx, ALL_BRANCHES, input.id);
    if (existing) {
      if (existing.branchId !== branchId) {
        throw new DomainError('not_found');
      }
      return { deposit: { deposit: toDepositView(existing) }, replayed: true };
    }

    const now = clock.now();
    const businessDate: BusinessDate = businessDateOf(now);
    requireUsableBranch(tx, branchId);
    if (findLiveDeposit(tx, branchId, businessDate) !== null) {
      throw new DomainError('deposit_already_open');
    }
    consumeCap(tx, 'deposits', now);

    const { expectedCashAmount, cashSalesAmount } = recomputeExpectedCash(
      tx,
      branchId,
      businessDate,
    );
    if (expectedCashAmount !== input.expectedCashAmount) {
      throw expectedCashMoved(expectedCashAmount, input.amount);
    }
    if (requiresSurplusReason(input.amount, cashSalesAmount) && input.surplusReason === undefined) {
      throw validationError({ surplusReason: 'required' });
    }

    insertDeposit(
      tx,
      {
        id: input.id,
        branchId,
        businessDate,
        amount: input.amount,
        note: input.note,
        expectedCashAmount,
        varianceAmount: depositVariance(input.amount, expectedCashAmount),
        surplusReason: input.surplusReason ?? null,
        submittedById: actor.userId,
      },
      now,
    );

    const stored = findDeposit(tx, ALL_BRANCHES, input.id);
    if (!stored) {
      throw new Error('The deposit that was just written could not be read back');
    }
    appendDepositSubmitted(tx, stored, locale, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId,
      action: 'deposit_submitted',
      recordKind: 'deposit',
      recordId: input.id,
      now,
    });
    return { deposit: { deposit: toDepositView(stored) }, replayed: false };
  });
}

/**
 * FR-51, flow 3: the owner confirms or rejects one submitted deposit.
 *
 * Two guards, in this order. **The recompute guard:** the FR-50 arithmetic is computed again
 * inside the transaction and compared with the figure the owner's screen showed; a void or a
 * late expense that moved it answers `409 expected_cash_changed` carrying the new figure and
 * the new variance, and nothing is decided (flow 3 3c). **The transition guard:**
 * `UPDATE … WHERE id = ? AND status = 'submitted'`; zero rows means another session decided
 * it already (`409 deposit_already_decided`, flow 3 3a).
 */
export function decideDeposit(
  depositId: string,
  input: DepositDecisionRequest,
  scope: BranchScope,
  actor: Actor,
  locale: Locale,
  clock: Clock,
): DepositResponse {
  return writeTransaction((tx) => {
    const record = findDeposit(tx, scope, depositId);
    if (!record) {
      throw new DomainError('not_found');
    }
    if (record.status !== 'submitted') {
      throw new DomainError('deposit_already_decided');
    }

    const { expectedCashAmount } = recomputeExpectedCash(tx, record.branchId, record.businessDate);
    if (expectedCashAmount !== input.expectedCashAmount) {
      throw expectedCashMoved(expectedCashAmount, record.amount);
    }

    const now = clock.now();
    const decided =
      input.decision === 'confirm'
        ? { status: 'confirmed' as const, rejectReason: null }
        : { status: 'rejected' as const, rejectReason: input.rejectReason ?? null };
    if (!decideDepositStatus(tx, record.id, decided, actor.userId, now)) {
      throw new DomainError('deposit_already_decided');
    }

    const stored = findDeposit(tx, ALL_BRANCHES, record.id);
    if (!stored) {
      throw new Error('The deposit that was just decided could not be read back');
    }
    appendDepositDecided(tx, stored, locale, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: record.branchId,
      action: 'deposit_decided',
      recordKind: 'deposit',
      recordId: record.id,
      now,
    });
    return { deposit: readDeposit(tx, record.id) };
  });
}
