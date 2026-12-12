import type { Rupiah, SignedRupiah } from './money';

/**
 * The cash rules (FR-48 to FR-51), as pure integer arithmetic: expected cash, the signed
 * deposit variance, the surplus guard and the petty-cash balance. No division happens here,
 * so nothing rounds and every figure can be reproduced by hand (BR-2).
 */

/** FR-48: the seven categories an expense may carry. The order is the one the form shows. */
export const EXPENSE_CATEGORIES = [
  'ingredients',
  'packaging',
  'transport',
  'utilities',
  'repairs',
  'staff_meal',
  'other',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

/** FR-48: where the money came from. `petty_cash` moves the branch's petty-cash balance. */
export const EXPENSE_SOURCES = ['till', 'petty_cash'] as const;
export type ExpenseSource = (typeof EXPENSE_SOURCES)[number];

export const EXPENSE_STATUSES = ['recorded', 'void'] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

/** FR-49: the three kinds of petty-cash ledger row. Only `top_up` has no expense behind it. */
export const PETTY_CASH_KINDS = ['top_up', 'expense', 'expense_void'] as const;
export type PettyCashKind = (typeof PETTY_CASH_KINDS)[number];

export const DEPOSIT_STATUSES = ['submitted', 'confirmed', 'rejected'] as const;
export type DepositStatus = (typeof DEPOSIT_STATUSES)[number];

/** FR-51: the fixed list of rejection reasons. */
export const DEPOSIT_REJECT_REASONS = [
  'short',
  'surplus',
  'wrong_date',
  'duplicate',
  'other',
] as const;
export type DepositRejectReason = (typeof DEPOSIT_REJECT_REASONS)[number];

/** What the owner may do with one submitted deposit. */
export const DEPOSIT_DECISIONS = ['confirm', 'reject'] as const;
export type DepositDecision = (typeof DEPOSIT_DECISIONS)[number];

/** FR-48: one expense, and therefore one petty-cash movement, in rupiah. */
export const MAX_EXPENSE_AMOUNT = 50_000_000;
/** FR-51: one deposit, and the petty-cash balance's ceiling. */
export const MAX_DEPOSIT_AMOUNT = 100_000_000;
/** FR-48: the note on an expense; 0 means a note is optional. */
export const MAX_EXPENSE_NOTE_LENGTH = 200;
/** The reason a surplus needs (flow 2 4b) and the one a void carries (FR-48). */
export const MIN_REASON_LENGTH = 3;
export const MAX_REASON_LENGTH = 200;

/**
 * Flow 2 4b: a deposit more than this above the day's cash sales is a mistake more often
 * than a fact, so it is accepted only with a reason.
 */
export const SURPLUS_TOLERANCE_AMOUNT = 1_000_000;

/**
 * **FR-50.** Expected cash to deposit for one branch and business date: the totals of its
 * non-void cash sales minus its non-void expenses paid from the till. Signed, because a
 * branch that paid more from the till than it took in cash owes nothing and is short.
 *
 * The PRD's worked example: cash sales Rp 1.250.000, till expenses Rp 85.000 → Rp 1.165.000.
 */
export function expectedCash(cashSalesAmount: Rupiah, tillExpensesAmount: Rupiah): SignedRupiah {
  return cashSalesAmount - tillExpensesAmount;
}

/**
 * FR-51: what was handed over minus what was expected. Negative is short, positive is over.
 * A deposit of Rp 1.160.000 against Rp 1.165.000 expected has a variance of −Rp 5.000.
 */
export function depositVariance(
  depositedAmount: Rupiah,
  expectedCashAmount: SignedRupiah,
): SignedRupiah {
  return depositedAmount - expectedCashAmount;
}

/**
 * Flow 2 4b: a surplus beyond the tolerance, or nothing at all on a day that took cash,
 * needs a written reason before it may be submitted.
 *
 * A deposit of Rp 0 on a day with **no** cash sales needs none: that is an ordinary quiet day
 * and the screen says so (04-ui-plan.md 13.6). This reconciles flow 2 4b, which asks for a
 * reason on any amount of 0, with FR-51, which allows an amount of 0.
 */
export function requiresSurplusReason(depositedAmount: Rupiah, cashSalesAmount: Rupiah): boolean {
  if (depositedAmount === 0) {
    return cashSalesAmount > 0;
  }
  return depositedAmount > cashSalesAmount + SURPLUS_TOLERANCE_AMOUNT;
}

/**
 * **FR-49.** The balance after one signed petty-cash movement, or `'below_zero'` when the
 * movement would take it under 0 — which the caller reports with the current balance stated.
 * The guarded update in `features/cash/repository.applyPettyCashEntry` is what enforces it
 * under concurrency; this function is what the browser uses to say so before sending.
 */
export function pettyCashAfter(balanceAmount: Rupiah, delta: SignedRupiah): Rupiah | 'below_zero' {
  const next = balanceAmount + delta;
  return next < 0 ? 'below_zero' : next;
}

/** The signed ledger delta of one petty-cash row, from its kind and its amount (FR-49). */
export function pettyCashDelta(kind: PettyCashKind, amount: Rupiah): SignedRupiah {
  return kind === 'expense' ? -amount : amount;
}
