import { z } from 'zod';
import {
  DEPOSIT_DECISIONS,
  DEPOSIT_REJECT_REASONS,
  EXPENSE_CATEGORIES,
  EXPENSE_SOURCES,
  MAX_DEPOSIT_AMOUNT,
  MAX_EXPENSE_AMOUNT,
  MAX_EXPENSE_NOTE_LENGTH,
  MAX_REASON_LENGTH,
  MIN_REASON_LENGTH,
  type DepositRejectReason,
  type DepositStatus,
  type ExpenseCategory,
  type ExpenseSource,
  type ExpenseStatus,
  type PettyCashKind,
} from '@/domain/cash';
import { isUuid } from '@/domain/ids';
import type { Role } from '@/domain/permissions';
import { isBusinessDate } from '@/domain/time';

/**
 * The request and response shapes of `features/cash` (FR-48 to FR-51). None of them carries a
 * cost, a margin or another branch's figure: the whole feature is readable by a staff session
 * for its own branch, and the owner's screens add branches, not columns.
 */
const uuidSchema = z.string().refine(isUuid, 'invalid_format');
const businessDateSchema = z.string().refine(isBusinessDate, 'range_invalid_date');

/** FR-23: letters, digits, spaces and `. , - ( ) / & ' %`. */
const NOTE_CHARACTERS = /^[\p{L}\p{Nd} .,\-()/&'%]*$/u;
const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, ' ');

/** A note is optional (0 characters) and never longer than 200 (FR-48). */
const noteSchema = z
  .string()
  .transform(collapseSpaces)
  .pipe(
    z
      .string()
      .max(MAX_EXPENSE_NOTE_LENGTH)
      .refine((value) => NOTE_CHARACTERS.test(value), 'invalid_characters'),
  );

/** A reason has to say something: 3 to 200 characters (a void reason, a surplus reason). */
const reasonSchema = z
  .string()
  .transform(collapseSpaces)
  .pipe(
    z
      .string()
      .min(MIN_REASON_LENGTH)
      .max(MAX_REASON_LENGTH)
      .refine((value) => NOTE_CHARACTERS.test(value), 'invalid_characters'),
  );

const expenseAmountSchema = z.int().min(1).max(MAX_EXPENSE_AMOUNT);

/**
 * FR-48: one expense at one branch. `id` is the record's primary key and its idempotency key,
 * so a resend after a lost answer returns the stored expense rather than spending twice.
 * `branchId` is optional for staff (it must equal their own) and required for the owner.
 */
export const expenseRequestSchema = z.strictObject({
  id: uuidSchema,
  branchId: uuidSchema.optional(),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: expenseAmountSchema,
  source: z.enum(EXPENSE_SOURCES),
  note: noteSchema,
});
export type ExpenseRequest = z.infer<typeof expenseRequestSchema>;

/**
 * FR-48, the owner's edit. At least one property. The business date and the branch are never
 * editable: a trigger refuses a change of `branch_id` (FR-39) and a mistaken date is
 * corrected by voiding the expense and recording it again.
 */
export const expenseUpdateRequestSchema = z
  .strictObject({
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    amount: expenseAmountSchema.optional(),
    source: z.enum(EXPENSE_SOURCES).optional(),
    note: noteSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'required');
export type ExpenseUpdateRequest = z.infer<typeof expenseUpdateRequestSchema>;

export const expenseVoidRequestSchema = z.strictObject({ reason: reasonSchema });
export type ExpenseVoidRequest = z.infer<typeof expenseVoidRequestSchema>;

/** FR-49: the owner puts money into one branch's petty cash. */
export const pettyCashTopUpRequestSchema = z.strictObject({
  id: uuidSchema,
  branchId: uuidSchema,
  amount: expenseAmountSchema,
  note: noteSchema,
});
export type PettyCashTopUpRequest = z.infer<typeof pettyCashTopUpRequestSchema>;

/**
 * FR-50, FR-51: the branch hands over the day's cash. `expectedCashAmount` is the figure the
 * screen showed; the server recomputes it and refuses the submission when it has moved, so a
 * stored deposit's snapshot is always a figure that was true when it was taken.
 */
export const depositRequestSchema = z.strictObject({
  id: uuidSchema,
  branchId: uuidSchema.optional(),
  amount: z.int().min(0).max(MAX_DEPOSIT_AMOUNT),
  note: noteSchema,
  surplusReason: reasonSchema.optional(),
  expectedCashAmount: z.int().min(-MAX_DEPOSIT_AMOUNT).max(MAX_DEPOSIT_AMOUNT),
});
export type DepositRequest = z.infer<typeof depositRequestSchema>;

/**
 * FR-51, flow 3 3c: the owner's decision carries the arithmetic they saw. The server
 * recomputes it inside the transaction and answers `409 expected_cash_changed` when a void or
 * a late expense has moved it, so the owner always confirms a figure that is still true.
 */
export const depositDecisionRequestSchema = z
  .strictObject({
    decision: z.enum(DEPOSIT_DECISIONS),
    rejectReason: z.enum(DEPOSIT_REJECT_REASONS).optional(),
    expectedCashAmount: z.int().min(-MAX_DEPOSIT_AMOUNT).max(MAX_DEPOSIT_AMOUNT),
  })
  .refine(
    (value) => (value.decision === 'reject') === (value.rejectReason !== undefined),
    'required',
  );
export type DepositDecisionRequest = z.infer<typeof depositDecisionRequestSchema>;

/* -------------------------------------------------------------------------- */
/* List parameters                                                            */
/* -------------------------------------------------------------------------- */

export const EXPENSES_PAGE_SIZE = 50;
export const DEPOSITS_PAGE_SIZE = 50;
export const PETTY_CASH_PAGE_SIZE = 50;

/** The URL parameters of `/kelola-pengeluaran` and `/pengeluaran` (FR-48). All optional. */
export const expenseListParamsSchema = z.object({
  from: businessDateSchema.optional(),
  to: businessDateSchema.optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  source: z.enum(EXPENSE_SOURCES).optional(),
  branchId: uuidSchema.optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type ExpenseListParams = z.infer<typeof expenseListParamsSchema>;

/** The URL parameters of `/setoran-kas` (FR-51). */
export const depositListParamsSchema = z.object({
  status: z.enum(['submitted', 'confirmed', 'rejected']).optional(),
  branchId: uuidSchema.optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type DepositListParams = z.infer<typeof depositListParamsSchema>;

/* -------------------------------------------------------------------------- */
/* Response shapes                                                            */
/* -------------------------------------------------------------------------- */

export type ExpenseView = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  category: ExpenseCategory;
  amount: number;
  currency: 'IDR';
  source: ExpenseSource;
  note: string;
  status: ExpenseStatus;
  recordedBy: { role: Role; displayName: string };
  /** ISO 8601 UTC. */
  recordedAt: string;
  voidedBy: { role: Role; displayName: string } | null;
  voidedAt: string | null;
  voidReason: string | null;
};

export type ExpenseResponse = { expense: ExpenseView };

/** The figures above a list of expenses: what was spent in range, split by source (FR-48). */
export type ExpenseTotals = {
  totalAmount: number;
  tillAmount: number;
  pettyCashAmount: number;
  /** Voided expenses, excluded from the three figures above (FR-48). */
  voidedCount: number;
  voidedAmount: number;
};

export type ExpenseList = {
  range: { from: string; to: string };
  category: ExpenseCategory | null;
  source: ExpenseSource | null;
  /** The branch in scope, or `null` for every branch the actor may see. */
  branchId: string | null;
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  totals: ExpenseTotals;
  rows: ExpenseView[];
};

/** What `/pengeluaran` renders: today at this branch, its petty-cash balance, its expenses. */
export type BranchExpenseSheet = {
  branch: { id: string; name: string; code: string };
  businessDate: string;
  pettyCashBalanceAmount: number;
  todayTotalAmount: number;
  currency: 'IDR';
  rows: ExpenseView[];
};

export type PettyCashEntryView = {
  id: number;
  branchId: string;
  branchName: string;
  kind: PettyCashKind;
  amountDelta: number;
  currency: 'IDR';
  expenseId: string | null;
  note: string;
  recordedBy: { role: Role; displayName: string };
  createdAt: string;
  /** The branch's balance right after this row. */
  balanceAfter: number;
};

export type PettyCashAccountView = {
  branchId: string;
  branchName: string;
  branchCode: string;
  isActive: boolean;
  balanceAmount: number;
  currency: 'IDR';
  /** This calendar month, so the owner can see the rhythm of a branch's petty cash. */
  topUpThisMonthAmount: number;
  spentThisMonthAmount: number;
};

export type PettyCashTopUpResponse = { entry: PettyCashEntryView; balanceAmount: number };

/** FR-49: `/petty-cash`. One branch in scope adds its ledger; every branch is the table. */
export type PettyCashView = {
  accounts: PettyCashAccountView[];
  branchId: string | null;
  totalBalanceAmount: number;
  currency: 'IDR';
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** Newest first, and empty unless exactly one branch is in scope. */
  entries: PettyCashEntryView[];
};

export type DepositView = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  amount: number;
  currency: 'IDR';
  note: string;
  status: DepositStatus;
  /** The FR-50 figure as it stood when the deposit was submitted. May be negative. */
  expectedCashAmount: number;
  /** `amount − expectedCashAmount`, as the database's CHECK ties it. */
  varianceAmount: number;
  surplusReason: string | null;
  rejectReason: DepositRejectReason | null;
  submittedBy: { role: Role; displayName: string };
  submittedAt: string;
  decidedBy: { role: Role; displayName: string } | null;
  decidedAt: string | null;
};

export type DepositResponse = { deposit: DepositView };

export type DepositList = {
  status: DepositStatus | null;
  branchId: string | null;
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  waiting: { count: number; amount: number };
  /** The sum of the variances of decided deposits this calendar month, signed. */
  varianceThisMonthAmount: number;
  currency: 'IDR';
  /** Submitted first and oldest first, because the list is a queue (flow 3). */
  rows: DepositView[];
};

/** The FR-50 arithmetic for one branch and business date, recomputed at read time. */
export type ExpectedCashBreakdown = {
  branch: { id: string; name: string; code: string };
  businessDate: string;
  cashSalesAmount: number;
  cashSaleCount: number;
  tillExpensesAmount: number;
  tillExpenseCount: number;
  expectedCashAmount: number;
  currency: 'IDR';
};

/** What `/setor-kas` renders: the arithmetic, and today's deposit if one was sent (FR-51). */
export type DepositSheet = {
  expected: ExpectedCashBreakdown;
  /** The live deposit for today, or `null` when the branch may still submit one. */
  deposit: DepositView | null;
  /** The last decided deposit of this branch, so the branch sees the owner's answer. */
  lastDecided: DepositView | null;
  surplusToleranceAmount: number;
};

/**
 * What `/setoran-kas/[id]` renders (flow 3 2): the stored deposit, the arithmetic recomputed
 * **now**, and the variance that follows from it. `hasMoved` is true when the recomputed
 * figure differs from the snapshot taken at submission, which is the state the owner must see
 * before deciding.
 */
export type DepositDecisionView = {
  deposit: DepositView;
  expected: ExpectedCashBreakdown;
  /** `deposit.amount − expected.expectedCashAmount`, signed. */
  currentVarianceAmount: number;
  hasMoved: boolean;
};
