import {
  EXPENSE_CATEGORIES,
  expectedCash,
  depositVariance,
  type DepositRejectReason,
  type DepositStatus,
  type ExpenseCategory,
  type ExpenseSource,
  type ExpenseStatus,
  type PettyCashKind,
} from '@/domain/cash';
import { formatDate, formatRupiah, formatSignedRupiah, type Locale } from '@/domain/format';
import type { OutboxEvent, OutboxReferenceKind } from '@/domain/outbox';
import type { Role } from '@/domain/permissions';
import { businessDateBounds, DAY_MS, HOUR_MS, type BusinessDate } from '@/domain/time';
import { formatMessage, getMessages } from '@/messages';
import { createRandom, deterministicUuid } from './random';

/**
 * DEMO DATA: the cash half of the seed (FR-48 to FR-51, architecture 11.1).
 *
 * Built **forwards** and in one pass per branch, because petty cash is a balance that may
 * never go below zero: the top-ups and the expenses that draw on it are walked in time order
 * with the running balance carried along, so invariant C holds by construction and
 * `findPettyCashMismatches` proves it on every reset.
 *
 * Two deliberate arrangements, both so a specified behaviour is reachable in the demo:
 *
 * 1. **One branch is left deliberately low.** `LOW_PETTY_CASH_BRANCH` ends the window with
 *    `LOW_PETTY_CASH_RESIDUE` and nothing more, so a visitor recording a petty-cash expense
 *    there meets the below-zero refusal of flow 2 3a without having to spend first.
 * 2. **Cabang Dago has no deposit for today.** A visitor signs in as its staff member, so
 *    `/setor-kas` must offer the form rather than "already sent" — the same reason the daily
 *    count leaves Dago's today open (`plan-counts.ts`).
 */
export type SeedExpense = {
  id: string;
  branchId: string;
  businessDate: BusinessDate;
  category: ExpenseCategory;
  amount: number;
  source: ExpenseSource;
  note: string;
  status: ExpenseStatus;
  recordedById: string;
  recordedAt: number;
  voidedById: string | null;
  voidedAt: number | null;
  voidReason: string | null;
};

export type SeedPettyCashEntry = {
  branchId: string;
  kind: PettyCashKind;
  amountDelta: number;
  expenseId: string | null;
  note: string;
  userId: string;
  idempotencyKey: string | null;
  createdAt: number;
};

export type SeedDeposit = {
  id: string;
  branchId: string;
  businessDate: BusinessDate;
  amount: number;
  note: string;
  status: DepositStatus;
  expectedCashAmount: number;
  varianceAmount: number;
  surplusReason: string | null;
  rejectReason: DepositRejectReason | null;
  submittedById: string;
  submittedAt: number;
  decidedById: string | null;
  decidedAt: number | null;
};

export type SeedOutboxMessage = {
  event: OutboxEvent;
  branchId: string | null;
  recipientRole: Role;
  recipientLabel: string;
  locale: Locale;
  messageText: string;
  referenceKind: OutboxReferenceKind;
  referenceId: string | null;
  createdAt: number;
};

export type CashPlan = {
  expenses: SeedExpense[];
  pettyCashEntries: SeedPettyCashEntry[];
  /** One row per branch, at the balance its own ledger lands on. */
  pettyCashAccounts: { branchId: string; balanceAmount: number }[];
  deposits: SeedDeposit[];
  messages: SeedOutboxMessage[];
};

export type CashBranch = {
  id: string;
  code: string;
  name: string;
  /** The last instant the branch traded: `now`, or when it was deactivated (FR-38). */
  openUntil: number;
};

/** The branch whose petty cash is nearly empty, and what it is left with. */
const LOW_PETTY_CASH_BRANCH = 'ANT';
const LOW_PETTY_CASH_RESIDUE = 25_000;

/** What the owner tops a branch's petty cash up with each month. */
const MONTHLY_TOP_UP: Record<string, number> = {
  DAG: 1_500_000,
  BBT: 1_200_000,
  ANT: 400_000,
  CHP: 600_000,
};
const DEFAULT_TOP_UP = 1_000_000;

/** Plausible whole-rupiah bands per category, and the demo note each one carries. */
const CATEGORY_SHAPE: Record<ExpenseCategory, { from: number; to: number; note: string }> = {
  ingredients: { from: 150_000, to: 950_000, note: 'Tambahan susu dan biji kopi (demo)' },
  packaging: { from: 60_000, to: 420_000, note: 'Gelas dan tutup (demo)' },
  transport: { from: 25_000, to: 120_000, note: 'Ongkos kirim bahan (demo)' },
  utilities: { from: 180_000, to: 850_000, note: 'Listrik dan air (demo)' },
  repairs: { from: 75_000, to: 600_000, note: 'Perawatan mesin kopi (demo)' },
  staff_meal: { from: 40_000, to: 150_000, note: 'Makan karyawan (demo)' },
  other: { from: 30_000, to: 200_000, note: 'Kebutuhan lain cabang (demo)' },
};

/** 19.00 WIB: after the busy part of the day, before the branch closes. */
const EXPENSE_HOUR = 19;
/** 22.30 WIB: the deposit is handed over after closing. */
const DEPOSIT_HOUR = 22.5;
/** 09.00 WIB the next morning: the owner decides. */
const DECISION_HOUR = 9;

const at = (businessDate: BusinessDate, hours: number) =>
  businessDateBounds(businessDate).start.getTime() + hours * HOUR_MS;

/** The seeded cash takings of one branch and date, as the FR-50 arithmetic needs them. */
export type CashTakingsIndex = Map<string, number>;

export const takingsKey = (branchId: string, businessDate: BusinessDate) =>
  `${branchId}|${businessDate}`;

type BranchEvents = {
  expenses: SeedExpense[];
  entries: SeedPettyCashEntry[];
  balance: number;
};

/**
 * One branch's expenses and petty-cash ledger for the window, in time order. The source of
 * each expense is decided against the running balance, so a petty-cash expense is never
 * seeded that the application itself would have refused.
 */
function planBranchSpending(
  branch: CashBranch,
  dates: BusinessDate[],
  ownerId: string,
  staffId: string,
): BranchEvents {
  const random = createRandom(`expenses:${branch.code}`);
  const topUp = MONTHLY_TOP_UP[branch.code] ?? DEFAULT_TOP_UP;
  const expenses: SeedExpense[] = [];
  const entries: SeedPettyCashEntry[] = [];
  let balance = 0;
  let toppedUpMonth = '';

  dates.forEach((businessDate, index) => {
    if (at(businessDate, EXPENSE_HOUR) > branch.openUntil) {
      return;
    }
    // One top-up per branch per calendar month, and one at the start of the window so the
    // first weeks are not spent from an empty box.
    const month = businessDate.slice(0, 7);
    if (month !== toppedUpMonth) {
      toppedUpMonth = month;
      const topUpAt = Math.min(at(businessDate, 8), branch.openUntil);
      balance += topUp;
      entries.push({
        branchId: branch.id,
        kind: 'top_up',
        amountDelta: topUp,
        expenseId: null,
        note: 'Top-up kas kecil bulanan (demo)',
        userId: ownerId,
        idempotencyKey: deterministicUuid(`top-up:${branch.code}:${month}`),
        createdAt: topUpAt,
      });
    }

    // Two to five expenses per branch per week: a date carries one with probability ~0,5.
    if (random.next() > 0.5) {
      return;
    }
    const category = EXPENSE_CATEGORIES[index % EXPENSE_CATEGORIES.length];
    const shape = CATEGORY_SHAPE[category];
    const amount = random.integer(shape.from / 1_000, shape.to / 1_000) * 1_000;
    const fromPettyCash = random.next() < 0.35 && balance - amount >= 0;
    const id = deterministicUuid(`expense:${branch.code}:${businessDate}:${category}`);
    const recordedAt = Math.min(at(businessDate, EXPENSE_HOUR), branch.openUntil);
    expenses.push({
      id,
      branchId: branch.id,
      businessDate,
      category,
      amount,
      source: fromPettyCash ? 'petty_cash' : 'till',
      note: shape.note,
      status: 'recorded',
      recordedById: staffId,
      recordedAt,
      voidedById: null,
      voidedAt: null,
      voidReason: null,
    });
    if (fromPettyCash) {
      balance -= amount;
      entries.push({
        branchId: branch.id,
        kind: 'expense',
        amountDelta: -amount,
        expenseId: id,
        note: shape.note,
        userId: staffId,
        idempotencyKey: null,
        createdAt: recordedAt,
      });
    }
  });

  return { expenses, entries, balance };
}

/**
 * The one seeded void (FR-48): the branch's second petty-cash expense is voided by the owner
 * the next morning, which appends the `expense_void` reversal and puts the money back — the
 * pair of ledger rows invariant C's third clause asserts.
 */
function voidOnePettyCashExpense(events: BranchEvents, ownerId: string): void {
  const candidates = events.expenses.filter((expense) => expense.source === 'petty_cash');
  const chosen = candidates[1] ?? candidates[0];
  if (!chosen) {
    return;
  }
  const voidedAt = chosen.recordedAt + 14 * HOUR_MS;
  chosen.status = 'void';
  chosen.voidedById = ownerId;
  chosen.voidedAt = voidedAt;
  chosen.voidReason = 'Dicatat dua kali (demo)';
  events.balance += chosen.amount;
  events.entries.push({
    branchId: chosen.branchId,
    kind: 'expense_void',
    amountDelta: chosen.amount,
    expenseId: chosen.id,
    note: 'Pembatalan pengeluaran (demo)',
    userId: ownerId,
    idempotencyKey: null,
    createdAt: voidedAt,
  });
}

/**
 * Brings the chosen branch down to `LOW_PETTY_CASH_RESIDUE` with one last petty-cash expense,
 * so the below-zero refusal of flow 2 3a is reachable in the demo without spending first.
 */
function emptyPettyCash(
  events: BranchEvents,
  branch: CashBranch,
  lastDate: BusinessDate,
  staffId: string,
): void {
  const amount = events.balance - LOW_PETTY_CASH_RESIDUE;
  if (amount <= 0) {
    return;
  }
  const id = deterministicUuid(`expense:${branch.code}:${lastDate}:low-petty-cash`);
  const recordedAt = Math.min(at(lastDate, EXPENSE_HOUR + 1), branch.openUntil);
  events.expenses.push({
    id,
    branchId: branch.id,
    businessDate: lastDate,
    category: 'repairs',
    amount,
    source: 'petty_cash',
    note: 'Servis besar mesin kopi (demo)',
    status: 'recorded',
    recordedById: staffId,
    recordedAt,
    voidedById: null,
    voidedAt: null,
    voidReason: null,
  });
  events.entries.push({
    branchId: branch.id,
    kind: 'expense',
    amountDelta: -amount,
    expenseId: id,
    note: 'Servis besar mesin kopi (demo)',
    userId: staffId,
    idempotencyKey: null,
    createdAt: recordedAt,
  });
  events.balance = LOW_PETTY_CASH_RESIDUE;
}

/** The till spending of one branch and date, which is the second half of FR-50. */
function tillSpendingOf(expenses: SeedExpense[], branchId: string, businessDate: BusinessDate) {
  return expenses
    .filter(
      (expense) =>
        expense.branchId === branchId &&
        expense.businessDate === businessDate &&
        expense.source === 'till' &&
        expense.status === 'recorded',
    )
    .reduce((sum, expense) => sum + expense.amount, 0);
}

/**
 * One deposit per active branch per past date it traded (FR-51). The variance is mostly 0,
 * with a few short days, one surplus that carries its reason, and one rejected deposit
 * followed by the corrected one for the same date — which the partial unique index allows
 * precisely because a rejected deposit does not occupy the date.
 */
function planDeposits(input: {
  branch: CashBranch;
  dates: BusinessDate[];
  today: BusinessDate;
  now: number;
  ownerId: string;
  staffId: string;
  expenses: SeedExpense[];
  takings: CashTakingsIndex;
  /** The branches that leave today open for a visitor to deposit. */
  openToday: boolean;
}): SeedDeposit[] {
  const { branch, dates, today, now, ownerId, staffId, expenses, takings } = input;
  const random = createRandom(`deposits:${branch.code}`);
  const deposits: SeedDeposit[] = [];
  const rejectedOn = dates[Math.floor(dates.length / 2)];

  const isTradingNow = branch.openUntil >= now;

  for (const businessDate of dates) {
    const isToday = businessDate === today;
    // Today belongs to the branch that is still trading, and only when it has taken cash: a
    // deactivated branch hands nothing over, and a deposit of Rp 0 against no sales would be
    // a row the owner has no reason to look at.
    if (isToday && (input.openToday || !isTradingNow)) {
      continue;
    }
    const submittedAt = isToday ? now - 5 * 60_000 : at(businessDate, DEPOSIT_HOUR);
    if (submittedAt > branch.openUntil || submittedAt > now) {
      continue;
    }
    const cashSalesAmount = takings.get(takingsKey(branch.id, businessDate)) ?? 0;
    if (cashSalesAmount === 0) {
      continue;
    }
    const expectedCashAmount = expectedCash(
      cashSalesAmount,
      tillSpendingOf(expenses, branch.id, businessDate),
    );

    // Most days match to the rupiah; a few are short, and one day is over.
    const draw = random.next();
    const offset =
      draw < 0.78 ? 0 : draw < 0.93 ? -random.integer(1, 20) * 1_000 : random.integer(1, 8) * 1_000;
    const amount = Math.max(0, expectedCashAmount + offset);
    const decidedAt = at(businessDate, 24 + DECISION_HOUR);
    const waiting = isToday || decidedAt > now;

    if (businessDate === rejectedOn) {
      // A deposit rejected as a duplicate, and the corrected one for the same date.
      deposits.push({
        id: deterministicUuid(`deposit:${branch.code}:${businessDate}:rejected`),
        branchId: branch.id,
        businessDate,
        amount: Math.max(0, expectedCashAmount * 2),
        note: 'Setoran ganda (demo)',
        status: 'rejected',
        expectedCashAmount,
        varianceAmount: depositVariance(Math.max(0, expectedCashAmount * 2), expectedCashAmount),
        surplusReason: 'Dicatat dua kali oleh staf (demo)',
        rejectReason: 'duplicate',
        submittedById: staffId,
        submittedAt,
        decidedById: ownerId,
        decidedAt: Math.min(decidedAt, now),
      });
    }

    deposits.push({
      id: deterministicUuid(`deposit:${branch.code}:${businessDate}`),
      branchId: branch.id,
      businessDate,
      amount,
      note: '',
      status: waiting ? 'submitted' : 'confirmed',
      expectedCashAmount,
      varianceAmount: depositVariance(amount, expectedCashAmount),
      surplusReason: offset > 0 ? 'Uang kembalian hari sebelumnya ikut disetor (demo)' : null,
      rejectReason: null,
      submittedById: staffId,
      submittedAt,
      decidedById: waiting ? null : ownerId,
      decidedAt: waiting ? null : decidedAt,
    });
  }
  return deposits;
}

/**
 * The seeded outbox rows (architecture 10.4). `daily_closing` is seed-only — nothing in a
 * live request produces one — and makes up most of them; the deposit events are seeded for
 * the deposits that are still waiting and for those decided in the last three days, so all
 * three kinds are visible on `/pengaturan/pesan` without 360 near-identical rows.
 */
function planMessages(input: {
  branches: CashBranch[];
  dates: BusinessDate[];
  today: BusinessDate;
  now: number;
  expenses: SeedExpense[];
  deposits: SeedDeposit[];
  takings: CashTakingsIndex;
  locale: Locale;
}): SeedOutboxMessage[] {
  const text = getMessages(input.locale).outbox;
  const owner = text.recipientOwner;
  const messages: SeedOutboxMessage[] = [];
  const recentFrom = input.now - 3 * DAY_MS;

  for (const branch of input.branches) {
    for (const businessDate of input.dates) {
      if (businessDate === input.today) {
        continue;
      }
      const closedAt = at(businessDate, 23);
      if (closedAt > branch.openUntil || closedAt > input.now) {
        continue;
      }
      const cashSalesAmount = input.takings.get(takingsKey(branch.id, businessDate)) ?? 0;
      if (cashSalesAmount === 0) {
        continue;
      }
      const deposit = input.deposits.find(
        (candidate) =>
          candidate.branchId === branch.id &&
          candidate.businessDate === businessDate &&
          candidate.status !== 'rejected',
      );
      messages.push({
        event: 'daily_closing',
        branchId: branch.id,
        recipientRole: 'owner',
        recipientLabel: owner,
        locale: input.locale,
        messageText: formatMessage(text.dailyClosing, {
          branch: branch.name,
          date: formatDate(businessDate, input.locale),
          cash: formatRupiah(cashSalesAmount),
          expenses: formatRupiah(tillSpendingOf(input.expenses, branch.id, businessDate)),
          deposit: deposit === undefined ? formatRupiah(0) : formatRupiah(deposit.amount),
        }),
        referenceKind: 'business_date',
        referenceId: businessDate,
        createdAt: closedAt,
      });
    }
  }

  for (const deposit of input.deposits) {
    const branch = input.branches.find((candidate) => candidate.id === deposit.branchId);
    if (!branch) {
      continue;
    }
    if (deposit.status === 'submitted') {
      messages.push({
        event: 'deposit_submitted',
        branchId: branch.id,
        recipientRole: 'owner',
        recipientLabel: owner,
        locale: input.locale,
        messageText: formatMessage(text.depositSubmitted, {
          branch: branch.name,
          date: formatDate(deposit.businessDate, input.locale),
          amount: formatRupiah(deposit.amount),
          expected: formatSignedRupiah(deposit.expectedCashAmount),
          variance: formatSignedRupiah(deposit.varianceAmount),
        }),
        referenceKind: 'deposit',
        referenceId: deposit.id,
        createdAt: deposit.submittedAt,
      });
      continue;
    }
    if (deposit.decidedAt === null || deposit.decidedAt < recentFrom) {
      continue;
    }
    const template = deposit.status === 'confirmed' ? text.depositConfirmed : text.depositRejected;
    messages.push({
      event: 'deposit_decided',
      branchId: branch.id,
      recipientRole: 'staff',
      recipientLabel: formatMessage(text.recipientStaff, { branch: branch.name }),
      locale: input.locale,
      messageText: formatMessage(template, {
        branch: branch.name,
        date: formatDate(deposit.businessDate, input.locale),
        amount: formatRupiah(deposit.amount),
        variance: formatSignedRupiah(deposit.varianceAmount),
        reason:
          deposit.rejectReason === null
            ? ''
            : getMessages(input.locale).depositRejectReasons[deposit.rejectReason],
      }),
      referenceKind: 'deposit',
      referenceId: deposit.id,
      createdAt: deposit.decidedAt,
    });
  }

  return messages.sort((a, b) => a.createdAt - b.createdAt);
}

export function planCash(input: {
  dates: BusinessDate[];
  today: BusinessDate;
  now: number;
  ownerId: string;
  branches: CashBranch[];
  staffByBranchId: Map<string, string>;
  /** The seeded cash takings per (branch, date), from the generated sales. */
  takings: CashTakingsIndex;
  /** The branch whose today is left free for a visitor to deposit (Cabang Dago). */
  openTodayBranchCode: string;
}): CashPlan {
  const expenses: SeedExpense[] = [];
  const pettyCashEntries: SeedPettyCashEntry[] = [];
  const pettyCashAccounts: { branchId: string; balanceAmount: number }[] = [];
  const deposits: SeedDeposit[] = [];
  const lastDate = input.dates[input.dates.length - 1];

  for (const branch of input.branches) {
    const staffId = input.staffByBranchId.get(branch.id) ?? input.ownerId;
    const events = planBranchSpending(branch, input.dates, input.ownerId, staffId);
    voidOnePettyCashExpense(events, input.ownerId);
    if (branch.code === LOW_PETTY_CASH_BRANCH) {
      emptyPettyCash(events, branch, lastDate, staffId);
    }
    expenses.push(...events.expenses);
    pettyCashEntries.push(...events.entries);
    pettyCashAccounts.push({ branchId: branch.id, balanceAmount: events.balance });
  }

  for (const branch of input.branches) {
    deposits.push(
      ...planDeposits({
        branch,
        dates: input.dates,
        today: input.today,
        now: input.now,
        ownerId: input.ownerId,
        staffId: input.staffByBranchId.get(branch.id) ?? input.ownerId,
        expenses,
        takings: input.takings,
        openToday: branch.code === input.openTodayBranchCode,
      }),
    );
  }

  return {
    expenses: expenses.sort((a, b) => a.recordedAt - b.recordedAt),
    pettyCashEntries: pettyCashEntries.sort((a, b) => a.createdAt - b.createdAt),
    pettyCashAccounts,
    deposits: deposits.sort((a, b) => a.submittedAt - b.submittedAt),
    messages: planMessages({
      branches: input.branches,
      dates: input.dates,
      today: input.today,
      now: input.now,
      expenses,
      deposits,
      takings: input.takings,
      locale: 'id',
    }),
  };
}
